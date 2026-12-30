import fs from "node:fs";
import path from "node:path";
import React from "react";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Footer } from "@/components/Footer";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";
import FinanciamientoPage from "@/app/financiamiento/page";
import NosotrosPage from "@/app/nosotros/page";
import SolucionesPage from "@/app/soluciones/page";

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

describe("Footer panorámico estilo Openbrief (Spec 010 — RF-22, RF-23, RF-25, RNF-1, RNF-3, RNF-5, CL-3, CL-5, CL-6, CL-8)", () => {
  beforeEach(() => {
    mockUsePathname.mockReturnValue("/");
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  describe("contenedor panorámico, fotografía crepuscular y respaldo onError (RF-23, RF-25, CL-3)", () => {
    it("marca el pie de página con data-navbar-dark-section='true', renderiza la fotografía crepuscular decorativa y respalda limpiamente sobre carbono si falla la imagen", () => {
      render(<Footer now={new Date("2026-05-01T12:00:00Z")} />);

      const footer = screen.getByRole("contentinfo", {
        name: "Pie de página de Panelios",
      });
      expect(footer).toHaveAttribute("data-navbar-dark-section", "true");
      expect(footer).toHaveClass("sw-footer");

      const surface = footer.querySelector<HTMLElement>(".sw-footer-surface");
      expect(surface).not.toBeNull();
      expect(surface).not.toHaveClass("sw-footer-surface--fallback");

      const bgImg = surface!.querySelector<HTMLImageElement>("img.sw-footer-bg-img");
      expect(bgImg).not.toBeNull();
      expect(bgImg).toHaveAttribute(
        "src",
        "/assets/seismic/seismic-twilight-cta.jpg",
      );
      expect(bgImg).toHaveAttribute("alt", "");
      expect(bgImg).toHaveAttribute("aria-hidden", "true");

      const veil = surface!.querySelector<HTMLElement>(".sw-footer-veil");
      expect(veil).not.toBeNull();
      expect(veil).toHaveAttribute("aria-hidden", "true");

      // Respaldo ante fallo de carga (CL-3): sin ícono roto y conservando legibilidad
      fireEvent.error(bgImg!);
      expect(surface!.querySelector("img.sw-footer-bg-img")).toBeNull();
      expect(surface).toHaveClass("sw-footer-surface--fallback");
      expect(
        within(footer).getByRole("heading", {
          level: 2,
          name: "Convierte tu casa en un oasis de luz",
        }),
      ).toBeInTheDocument();
    });
  });

  describe("Nivel 1 — Invitación CTA centrada sobre la fotografía (RF-23)", () => {
    it("muestra la insignia translúcida, titular H2, bajada reducida y únicamente el CTA principal Aqua Splash hacia /cotizador", () => {
      render(<Footer now={new Date("2026-05-01T12:00:00Z")} />);

      const footer = screen.getByRole("contentinfo");
      const ctaZone = footer.querySelector<HTMLElement>(".sw-footer-cta");
      expect(ctaZone).not.toBeNull();

      const pill = ctaZone!.querySelector<HTMLElement>(".sw-footer-cta-pill");
      expect(pill).not.toBeNull();
      expect(pill).toHaveTextContent("Energía solar residencial en Santiago");
      expect(
        pill!.querySelector(".sw-footer-cta-pill-dot[aria-hidden='true']"),
      ).not.toBeNull();

      const heading = within(ctaZone!).getByRole("heading", {
        level: 2,
        name: "Convierte tu casa en un oasis de luz",
      });
      expect(heading).toBeInTheDocument();

      expect(
        within(ctaZone!).getByText(
          "Ingresa tu consumo eléctrico y la ubicación de tu vivienda para conocer una proyección clara antes de coordinar con nuestro equipo técnico.",
        ),
      ).toBeInTheDocument();

      const ctaLinks = within(ctaZone!).getAllByRole("link");
      expect(ctaLinks).toHaveLength(1);

      const primaryCta = ctaLinks[0];
      expect(primaryCta).toHaveAttribute("href", "/cotizador");
      expect(primaryCta).toHaveClass("sw-footer-cta-primary");
      const arrow = primaryCta.querySelector<HTMLElement>(".sw-footer-cta-arrow");
      expect(arrow).not.toBeNull();
      expect(arrow).toHaveTextContent("↗");
      expect(arrow).toHaveAttribute("aria-hidden", "true");
    });
  });

  describe("Nivel 2 — Panel glassmorphism, copyright dividido, marca Helios, 3 columnas H3 y PANELIOS monumental (RF-23, CL-5, CL-6, CL-8)", () => {
    it("renderiza la barra superior de copyright dividida de forma determinista con el año entregado", () => {
      const { rerender } = render(
        <Footer now={new Date("2026-05-01T12:00:00Z")} />,
      );

      const footer = screen.getByRole("contentinfo");
      const glass = footer.querySelector<HTMLElement>(".sw-footer-glass");
      expect(glass).not.toBeNull();

      const metaBar = glass!.querySelector<HTMLElement>(".sw-footer-meta-bar");
      expect(metaBar).not.toBeNull();
      expect(within(metaBar!).getByText("© 2026 Panelios")).toBeInTheDocument();
      expect(
        within(metaBar!).getByText("Todos los derechos reservados"),
      ).toBeInTheDocument();
      expect(
        metaBar!.querySelector(".sw-footer-copyright-divider[aria-hidden='true']"),
      ).not.toBeNull();

      rerender(<Footer now={new Date("2027-01-01T00:00:00Z")} />);
      expect(within(metaBar!).getByText("© 2027 Panelios")).toBeInTheDocument();
    });

    it("muestra marca Panelios limpia con PaneliosLogo (34×21), 3 columnas H3 (Empresa, Soluciones, Contacto con botones WhatsApp y Gmail) y PANELIOS decorativo", () => {
      render(<Footer now={new Date("2026-05-01T12:00:00Z")} />);

      const footer = screen.getByRole("contentinfo");
      const glass = footer.querySelector<HTMLElement>(".sw-footer-glass")!;

      const brandLink = within(glass).getByRole("link", {
        name: "Panelios — Inicio",
      });
      expect(brandLink).toHaveAttribute("href", "/");

      const brandLogoSvg = brandLink.querySelector("svg.sw-footer-brand-icon");
      expect(brandLogoSvg).not.toBeNull();
      expect(brandLogoSvg).toHaveAttribute("width", "34");
      expect(brandLogoSvg).toHaveAttribute("height", "21");
      expect(brandLogoSvg).toHaveAttribute("viewBox", "0 0 120 74");
      expect(brandLogoSvg).toHaveAttribute("fill", "currentColor");
      expect(brandLogoSvg).toHaveAttribute("aria-hidden", "true");
      expect(brandLogoSvg?.querySelectorAll("polygon")).toHaveLength(11);

      expect(within(brandLink).getByText("Panelios")).toHaveClass(
        "sw-footer-brand-name",
      );

      // Sin texto descriptivo largo ni "37 comunas · Santiago"
      expect(footer.textContent ?? "").not.toMatch(/37 comunas · Santiago/i);
      expect(footer.textContent ?? "").not.toMatch(
        /Instalaciones solares residenciales con integración estética discreta/i,
      );
      expect(footer.innerHTML).not.toMatch(/brand-icon\.png/i);
      expect(footer.innerHTML).not.toMatch(/solar\s*wave/i);

      // 3 columnas con encabezados H3 en capitalización normal
      const headingsH3 = within(glass).getAllByRole("heading", { level: 3 });
      expect(headingsH3.map((heading) => heading.textContent?.trim())).toEqual([
        "Empresa",
        "Soluciones",
        "Contacto",
      ]);

      // Columna Empresa (3 enlaces sin Inicio ni Soluciones)
      const navLandmark = within(glass).getByRole("navigation", {
        name: /Empresa en el pie de página/i,
      });
      const navLinks = within(navLandmark).getAllByRole("link");
      expect(navLinks.map((link) => link.textContent?.trim())).toEqual([
        "Financiamiento",
        "Nosotros",
        "Postventa",
        "Cotizador",
      ]);
      expect(navLinks.map((link) => link.getAttribute("href"))).toEqual([
        "/financiamiento",
        "/nosotros",
        "/postventa",
        "/cotizador",
      ]);

      // Columna Soluciones (3 enlaces)
      const solutionsLandmark = within(glass).getByRole("navigation", {
        name: /Soluciones solares en el pie de página/i,
      });
      const solutionLinks = within(solutionsLandmark).getAllByRole("link");
      expect(solutionLinks.map((link) => link.textContent?.trim())).toEqual([
        "On-Grid",
        "Off-Grid",
        "Híbrido",
      ]);
      expect(solutionLinks.map((link) => link.getAttribute("href"))).toEqual([
        "/soluciones/on-grid",
        "/soluciones/off-grid",
        "/soluciones/hibrido",
      ]);

      // Columna Contacto: botones WhatsApp y Gmail + horario (sin mail/número en texto plano)
      const wspLink = within(glass).getByRole("link", {
        name: /Contactar a Panelios por WhatsApp/i,
      });
      expect(wspLink).toHaveAttribute("href", "https://wa.me/56965919089");
      expect(wspLink).toHaveAttribute("target", "_blank");
      expect(wspLink).toHaveTextContent("WhatsApp");

      const emailLink = within(glass).getByRole("link", {
        name: /Escribir a Panelios por correo/i,
      });
      expect(emailLink).toHaveAttribute("href", "mailto:cotizaciones@panelios.cl");
      expect(emailLink).toHaveTextContent("Correo");

      expect(glass.textContent ?? "").not.toContain("cotizaciones@panelios.cl");
      expect(glass.textContent ?? "").not.toContain("gmromanivan@gmail.com");
      expect(glass.textContent ?? "").not.toContain("+569 65919089");

      expect(
        within(glass).getByText("Lunes a Viernes de 9:00 a 18:00 hrs"),
      ).toBeInTheDocument();

      // Marca monumental PANELIOS puramente decorativa en blanco sólido
      const wordmark = glass.querySelector<HTMLElement>(".sw-footer-wordmark");
      expect(wordmark).not.toBeNull();
      expect(wordmark).toHaveTextContent("PANELIOS");
      expect(wordmark).toHaveAttribute("aria-hidden", "true");
    });

    it("presenta Instagram, LinkedIn y Facebook como botones vectoriales inactivos (aria-disabled='true') sin navegar ni lanzar errores (CL-8)", async () => {
      const user = userEvent.setup();
      render(<Footer />);

      const footer = screen.getByRole("contentinfo");
      const socialGroup = within(footer).getByRole("group", {
        name: "Redes sociales de Panelios (próximamente)",
      });

      const socialControls = within(socialGroup).getAllByRole("button");
      expect(socialControls).toHaveLength(3);

      const expectedNames = ["Instagram", "LinkedIn", "Facebook"];
      for (let i = 0; i < expectedNames.length; i += 1) {
        const control = socialControls[i];
        const expectedName = expectedNames[i];

        expect(control).toHaveAttribute("aria-disabled", "true");
        expect(control).toHaveAttribute("type", "button");
        expect(control).not.toHaveAttribute("href");
        expect(control).toHaveAttribute(
          "aria-label",
          `${expectedName} de Panelios (inactivo por el momento)`,
        );

        const svg = control.querySelector("svg");
        expect(svg).not.toBeNull();
        expect(svg).toHaveAttribute("aria-hidden", "true");

        const clickEvent = new MouseEvent("click", {
          bubbles: true,
          cancelable: true,
        });
        fireEvent(control, clickEvent);
        expect(clickEvent.defaultPrevented).toBe(true);

        control.focus();
        expect(control).toHaveFocus();
        await expect(user.keyboard("{Enter}")).resolves.not.toThrow();
        await expect(user.click(control)).resolves.not.toThrow();
      }
    });
  });

  describe("contrato visual CSS en footer.css (RF-23, RNF-1, RNF-3, RNF-5, CL-5)", () => {
    it("cumple paleta Platino & Aqua Splash, radios 32px/24px, glassmorphism con respaldo @supports not #142026, foco #85ced1, objetivos >=44px, 0 uppercase, 0 background-clip: text y 0 colores retirados", () => {
      const cssPath = path.resolve(process.cwd(), "src/components/footer.css");
      const tsxPath = path.resolve(process.cwd(), "src/components/Footer.tsx");
      expect(fs.existsSync(cssPath)).toBe(true);

      const css = fs.readFileSync(cssPath, "utf-8");
      const tsx = fs.readFileSync(tsxPath, "utf-8");

      // Contenedor panorámico a ancho completo (0 bordes blancos laterales) y respaldo carbono #0c1317
      const surfaceBlock =
        css.match(/\.sw-footer-surface\s*\{[\s\S]*?\}/)?.[0] ?? "";
      expect(surfaceBlock).toMatch(/max-width:\s*none/i);
      expect(surfaceBlock).toMatch(/border-radius:\s*0/i);
      expect(surfaceBlock).toMatch(/#0c1317/i);
      expect(surfaceBlock).toMatch(/overflow:\s*hidden/i);

      // Botón CTA principal en Aqua Splash (#85ced1 / #04262b / #9edcdf / #6bbec2) y hover Spec 015 (220ms cubic-bezier(0.44, 0, 0.56, 1) + translateY(-2px))
      const ctaPrimaryBlock =
        css.match(/\.sw-footer-cta-primary\s*\{[\s\S]*?\}/)?.[0] ?? "";
      expect(ctaPrimaryBlock).toMatch(/#85ced1/i);
      expect(ctaPrimaryBlock).toMatch(/#04262b/i);
      expect(ctaPrimaryBlock).toMatch(
        /220ms\s+cubic-bezier\(\s*0\.44\s*,\s*0\s*,\s*0\.56\s*,\s*1\s*\)/i,
      );
      const ctaPrimaryHoverBlock =
        css.match(/\.sw-footer-cta-primary:hover\s*\{[\s\S]*?\}/)?.[0] ?? "";
      expect(ctaPrimaryHoverBlock).toMatch(/#9edcdf/i);
      expect(ctaPrimaryHoverBlock).toMatch(/translateY\(\s*-2px\s*\)/i);
      expect(css).toMatch(/\.sw-footer-cta-primary:active\s*\{[\s\S]*?#6bbec2/i);

      const ctaArrowBlock =
        css.match(/\.sw-footer-cta-arrow\s*\{[\s\S]*?\}/)?.[0] ?? "";
      expect(ctaArrowBlock).toMatch(
        /220ms\s+cubic-bezier\(\s*0\.44\s*,\s*0\s*,\s*0\.56\s*,\s*1\s*\)/i,
      );

      // Panel glassmorphism 24px, blur(24px), borde 1px rgba(255,255,255,0.22), overflow: hidden y respaldo @supports not #142026
      const glassBlock =
        css.match(/\.sw-footer-glass\s*\{[\s\S]*?\}/)?.[0] ?? "";
      expect(glassBlock).toMatch(/border-radius:\s*24px/i);
      expect(glassBlock).toMatch(/backdrop-filter:\s*blur\(24px\)/i);
      expect(glassBlock).toMatch(
        /border:\s*1px\s+solid\s+rgba\(\s*255,\s*255,\s*255,\s*0\.22\s*\)/i,
      );
      expect(glassBlock).toMatch(/overflow:\s*hidden/i);
      expect(css).toMatch(
        /@supports\s+not\s*\(\s*backdrop-filter:\s*blur\(1px\)\s*\)[\s\S]*?\.sw-footer-glass\s*\{[\s\S]*?#142026/i,
      );

      // Logo Helios 34×21 en #ffffff y marca monumental PANELIOS en #ffffff sólido
      const iconBlock =
        css.match(/\.sw-footer-brand-icon\s*\{[\s\S]*?\}/)?.[0] ?? "";
      expect(iconBlock).toMatch(/width:\s*34px\s*;/);
      expect(iconBlock).toMatch(/height:\s*21px\s*;/);
      expect(iconBlock).toMatch(/color:\s*#ffffff\s*;/i);

      const wordmarkBlock =
        css.match(/\.sw-footer-wordmark\s*\{[\s\S]*?\}/)?.[0] ?? "";
      expect(wordmarkBlock).toMatch(/color:\s*#ffffff\s*;/i);

      // Objetivos táctiles >= 44px y foco visible 2px solid #85ced1
      const socialBlock =
        css.match(/\.sw-footer-social-btn\s*\{[\s\S]*?\}/)?.[0] ?? "";
      expect(socialBlock).toMatch(/width:\s*44px\s*;/);
      expect(socialBlock).toMatch(/height:\s*44px\s*;/);
      expect(css).toMatch(/:focus-visible[\s\S]*?2px\s+solid[\s\S]*?#85ced1/i);
      expect(css).toMatch(/aria-disabled="true"/);

      // Breakpoints responsivos y movimiento reducido
      expect(css).toMatch(/@media\s*\(max-width:\s*(1024|899|900|768)px\)/);
      expect(css).toMatch(/@media\s*\(max-width:\s*(640|540|480)px\)/);
      expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);

      // Reglas editoriales y cromáticas estrictas
      expect(css).not.toMatch(/text-transform:\s*uppercase/i);
      expect(css).not.toMatch(/background-clip:\s*text/i);
      expect(css).not.toMatch(/#2dd4bf/i);
      expect(css).not.toMatch(/#0e7490/i);
      expect(css).not.toMatch(/solar\s*wave/i);
      expect(tsx).not.toMatch(/solar\s*wave/i);
      expect(tsx).not.toMatch(/brand-icon\.png/i);

      expect(findRetiredPaletteMatches(css)).toEqual([]);
      expect(findRetiredPaletteMatches(tsx)).toEqual([]);
    });
  });

  describe("integración en subpáginas permitidas y ausencia en rutas dedicadas (RF-22)", () => {
    it("monta Footer panorámico en Soluciones, Financiamiento y Nosotros usando la clase has-site-footer", () => {
      const subpages = [
        { pathname: "/soluciones", Component: SolucionesPage },
        { pathname: "/financiamiento", Component: FinanciamientoPage },
        { pathname: "/nosotros", Component: NosotrosPage },
      ];

      for (const { pathname, Component } of subpages) {
        mockUsePathname.mockReturnValue(pathname);
        const { container, unmount } = render(<Component />);

        const shell = container.firstElementChild;
        expect(shell).toHaveClass("has-site-footer");

        const footer = screen.getByRole("contentinfo");
        expect(footer).toHaveAttribute("data-navbar-dark-section", "true");
        expect(
          within(footer).getByRole("link", {
            name: /Contactar a Panelios por WhatsApp/i,
          }),
        ).toHaveAttribute("href", "https://wa.me/56965919089");
        expect(
          within(footer).getByRole("link", {
            name: /Escribir a Panelios por correo/i,
          }),
        ).toHaveAttribute("href", "mailto:cotizaciones@panelios.cl");

        unmount();
      }
    });

    it("mantiene el pie de página ausente en /cotizador, /ingresar y /administrador", () => {
      const excludedRoutes = [
        "src/app/cotizador/page.tsx",
        "src/app/ingresar/page.tsx",
        "src/app/administrador/page.tsx",
      ];

      for (const relPath of excludedRoutes) {
        const fullPath = path.resolve(process.cwd(), relPath);
        if (!fs.existsSync(fullPath)) continue;
        const source = fs.readFileSync(fullPath, "utf-8");
        expect(source, relPath).not.toMatch(
          /from\s+["']@\/components\/Footer["']/,
        );
        expect(source, relPath).not.toMatch(/<Footer\b/);
      }
    });
  });

  describe("cascada descendente Openbrief en el pie de página panorámico (Spec 015: RF-5, RF-6, CL-5)", () => {
    it("ordena insignia (0ms, pill sin blur) -> H2 (140ms) -> subtítulo (300ms, text) -> CTA (420ms, cta) -> panel glass (480ms, card)", () => {
      render(<Footer now={new Date("2026-05-01T12:00:00Z")} />);
      const footer = screen.getByRole("contentinfo");

      const pill = footer.querySelector<HTMLElement>(".sw-footer-cta-pill");
      expect(pill).not.toBeNull();
      expect(pill).toHaveClass("sw-scroll-reveal");
      expect(pill).toHaveAttribute("data-reveal-variant", "pill");
      expect(pill!.style.getPropertyValue("--sw-reveal-delay")).toBe("");

      const heading = footer.querySelector<HTMLElement>(
        ".sw-footer-cta-heading",
      );
      expect(heading).not.toBeNull();
      expect(heading).toHaveAttribute("data-reveal-level", "h2");
      const firstWord = heading!.querySelector<HTMLElement>(
        '[data-reveal-word-index="0"]',
      );
      expect(firstWord).not.toBeNull();
      expect(firstWord!.style.getPropertyValue("--sw-reveal-delay")).toBe(
        "140ms",
      );

      const subtitle = footer.querySelector<HTMLElement>(
        ".sw-footer-cta-subtitle",
      );
      expect(subtitle).toHaveAttribute("data-reveal-variant", "text");
      expect(subtitle!.style.getPropertyValue("--sw-reveal-delay")).toBe(
        "300ms",
      );

      const actions = footer.querySelector<HTMLElement>(
        ".sw-footer-cta-actions",
      );
      expect(actions).toHaveAttribute("data-reveal-variant", "cta");
      expect(actions!.style.getPropertyValue("--sw-reveal-delay")).toBe(
        "420ms",
      );

      const glass = footer.querySelector<HTMLElement>(".sw-footer-glass");
      expect(glass).toHaveAttribute("data-reveal-variant", "card");
      expect(glass!.style.getPropertyValue("--sw-reveal-delay")).toBe("480ms");
    });
  });
});
