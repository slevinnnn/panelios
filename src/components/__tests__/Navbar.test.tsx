import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Navbar } from "@/components/Navbar";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";

const mockUsePathname = vi.fn<() => string | null>();

vi.mock("next/navigation", () => ({
  usePathname: () => mockUsePathname(),
}));

vi.mock("next/link", () => ({
  default: React.forwardRef<
    HTMLAnchorElement,
    React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }
  >(function MockLink({ href, children, onClick, ...rest }, ref) {
    return (
      <a
        ref={ref}
        href={href}
        {...rest}
        onClick={(event) => {
          event.preventDefault();
          onClick?.(event);
        }}
      >
        {children}
      </a>
    );
  }),
}));

function setViewportWidth(width: number) {
  Object.defineProperty(window, "innerWidth", {
    writable: true,
    configurable: true,
    value: width,
  });
}

function setScrollY(value: number) {
  Object.defineProperty(window, "scrollY", {
    writable: true,
    configurable: true,
    value,
  });
}

function makeRect(top: number, height: number): DOMRect {
  return {
    top,
    bottom: top + height,
    height,
    width: 1280,
    left: 0,
    right: 1280,
    x: 0,
    y: top,
    toJSON: () => ({}),
  } as DOMRect;
}

describe("Navbar (Panelios — Spec 006)", () => {
  beforeEach(() => {
    mockUsePathname.mockReturnValue("/");
    setViewportWidth(1280);
    setScrollY(0);
    document.body.innerHTML = "";
  });

  afterEach(() => {
    vi.clearAllMocks();
    document.body.innerHTML = "";
  });

  describe("estructura de marca Panelios, landmark único y enlaces de escritorio (RF-8, RF-11, RF-13, RF-14)", () => {
    it("renderiza un único <header> (banner) con PaneliosLogo vectorial, PANELIOS, 4 enlaces sin Inicio y CTA Cotizar sin flecha ↗, compatible con variant", () => {
      const variants: Array<"hero" | "subpage" | undefined> = [
        undefined,
        "hero",
        "subpage",
      ];

      for (const variant of variants) {
        const { unmount } = render(<Navbar variant={variant} />);

        const banners = screen.getAllByRole("banner");
        expect(banners).toHaveLength(1);
        const banner = banners[0];
        expect(banner.tagName).toBe("HEADER");
        expect(banner).toHaveClass("sw-navbar");
        expect(banner).toHaveAttribute("data-surface");
        expect(banner).toHaveAttribute("data-pill");

        // Marca PANELIOS con PaneliosLogo (11 polígonos, 38x24, sin brand-icon.png ni aria-current)
        const brandLink = screen.getByRole("link", { name: "Panelios — Inicio" });
        expect(brandLink).toHaveAttribute("href", "/");
        expect(brandLink).not.toHaveAttribute("aria-current");
        expect(brandLink).toHaveClass("brand-link");
        expect(brandLink.textContent).toContain("PANELIOS");
        expect(brandLink.querySelector("img")).toBeNull();

        const logoSvg = brandLink.querySelector("svg");
        expect(logoSvg).not.toBeNull();
        expect(logoSvg).toHaveAttribute("viewBox", "0 0 120 74");
        expect(logoSvg).toHaveAttribute("width", "38");
        expect(logoSvg).toHaveAttribute("height", "24");
        expect(logoSvg).toHaveAttribute("fill", "currentColor");
        expect(logoSvg).toHaveAttribute("aria-hidden", "true");
        expect(logoSvg?.querySelectorAll("polygon")).toHaveLength(11);

        // 4 enlaces en orden exacto (sin Inicio)
        const desktopNav = screen.getByRole("navigation", {
          name: /Navegación principal/i,
        });
        const navLinks = within(desktopNav).getAllByRole("link");
        expect(navLinks.map((el) => el.textContent?.trim())).toEqual([
          "Soluciones",
          "Tecnologías",
          "Financiamiento",
          "Nosotros",
          "Postventa",
        ]);
        expect(navLinks.map((el) => el.getAttribute("href"))).toEqual([
          "/soluciones/off-grid",
          "/tecnologias",
          "/financiamiento",
          "/nosotros",
          "/postventa",
        ]);
        expect(within(desktopNav).queryByRole("link", { name: "Inicio" })).toBeNull();

        // CTA Cotizar sin flecha ↗ y fuera del <nav>
        const ctaLink = screen.getByRole("link", { name: "Cotizar" });
        expect(ctaLink).toHaveAttribute("href", "/cotizador");
        expect(ctaLink).toHaveClass("nav-cta");
        expect(ctaLink.textContent?.trim()).toBe("Cotizar");
        expect(ctaLink.textContent).not.toContain("↗");
        expect(within(desktopNav).queryByRole("link", { name: "Cotizar" })).toBeNull();

        // Cero menciones a Solar Wave o brand-icon.png en el DOM
        expect(banner.innerHTML).not.toMatch(/solar\s*wave/i);
        expect(banner.innerHTML).not.toContain("brand-icon.png");

        unmount();
      }
    });
  });

  describe("estado activo aria-current por ruta (RF-11)", () => {
    it("en Inicio (/) no asigna aria-current='page' ni a la marca PANELIOS ni a ningún enlace o CTA", () => {
      mockUsePathname.mockReturnValue("/");
      render(<Navbar />);

      const brandLink = screen.getByRole("link", { name: "Panelios — Inicio" });
      expect(brandLink).not.toHaveAttribute("aria-current");

      const desktopNav = screen.getByRole("navigation", {
        name: /Navegación principal/i,
      });
      for (const link of within(desktopNav).getAllByRole("link")) {
        expect(link).not.toHaveAttribute("aria-current");
        expect(link).not.toHaveClass("is-active");
      }

      const ctaLink = screen.getByRole("link", { name: "Cotizar" });
      expect(ctaLink).not.toHaveAttribute("aria-current");
      expect(ctaLink).not.toHaveClass("is-active");
    });

    it.each([
      { pathname: "/soluciones", activeLabel: "Soluciones" },
      { pathname: "/tecnologias", activeLabel: "Tecnologías" },
      { pathname: "/tecnologias/", activeLabel: "Tecnologías" },
      { pathname: "/financiamiento", activeLabel: "Financiamiento" },
      { pathname: "/nosotros", activeLabel: "Nosotros" },
    ])(
      "marca como activo únicamente $activeLabel en $pathname sin marcar la marca ni Cotizar",
      ({ pathname, activeLabel }) => {
        mockUsePathname.mockReturnValue(pathname);
        render(<Navbar />);

        expect(
          screen.getByRole("link", { name: "Panelios — Inicio" }),
        ).not.toHaveAttribute("aria-current");

        const desktopNav = screen.getByRole("navigation", {
          name: /Navegación principal/i,
        });
        for (const link of within(desktopNav).getAllByRole("link")) {
          if (link.textContent?.trim() === activeLabel) {
            expect(link).toHaveAttribute("aria-current", "page");
            expect(link).toHaveClass("is-active");
          } else {
            expect(link).not.toHaveAttribute("aria-current");
            expect(link).not.toHaveClass("is-active");
          }
        }

        const ctaLink = screen.getByRole("link", { name: "Cotizar" });
        expect(ctaLink).not.toHaveAttribute("aria-current");
        expect(ctaLink).not.toHaveClass("is-active");
      },
    );

    it("marca únicamente el botón Cotizar como activo en /cotizador", () => {
      mockUsePathname.mockReturnValue("/cotizador");
      render(<Navbar variant="subpage" />);

      const ctaLink = screen.getByRole("link", { name: "Cotizar" });
      expect(ctaLink).toHaveAttribute("aria-current", "page");
      expect(ctaLink).toHaveClass("is-active");

      const desktopNav = screen.getByRole("navigation", {
        name: /Navegación principal/i,
      });
      for (const link of within(desktopNav).getAllByRole("link")) {
        expect(link).not.toHaveAttribute("aria-current");
        expect(link).not.toHaveClass("is-active");
      }
      expect(
        screen.getByRole("link", { name: "Panelios — Inicio" }),
      ).not.toHaveAttribute("aria-current");
    });

    it.each([
      { pathname: "/soluciones/on-grid", activeSubLabel: "On-Grid" },
      { pathname: "/soluciones/off-grid", activeSubLabel: "Off-Grid" },
      { pathname: "/soluciones/off-grid/", activeSubLabel: "Off-Grid" },
      { pathname: "/soluciones/hibrido", activeSubLabel: "Híbrido" },
    ])(
      "marca aria-current='page' en Soluciones padre y en el subenlace $activeSubLabel (dropdown escritorio y .mobile-sublinks) para $pathname (RF-11, RNF-3)",
      async ({ pathname, activeSubLabel }) => {
        const user = userEvent.setup();
        mockUsePathname.mockReturnValue(pathname);
        render(<Navbar variant="hero" />);

        const desktopNav = screen.getByRole("navigation", {
          name: /Navegación principal/i,
        });
        const solucionesLink = within(desktopNav).getByRole("link", {
          name: "Soluciones",
        });
        expect(solucionesLink).toHaveAttribute("aria-current", "page");
        expect(solucionesLink).toHaveClass("is-active");

        // Dropdown de escritorio
        await user.hover(solucionesLink);
        const dropdown = screen.getByRole("list", {
          name: /Submenú de Soluciones/i,
        });
        for (const subLink of within(dropdown).getAllByRole("link")) {
          const title = subLink
            .querySelector(".dropdown-item-title")
            ?.textContent?.trim();
          if (title === activeSubLabel) {
            expect(subLink).toHaveAttribute("aria-current", "page");
            expect(subLink).toHaveClass("is-active");
          } else {
            expect(subLink).not.toHaveAttribute("aria-current");
            expect(subLink).not.toHaveClass("is-active");
          }
        }

        // Menú móvil (.mobile-sublinks)
        setViewportWidth(360);
        fireEvent(window, new Event("resize"));
        await user.click(
          screen.getByRole("button", { name: /Abrir menú de navegación/i }),
        );
        const mobileDrawer = screen.getByRole("navigation", {
          name: /Menú móvil/i,
        });
        const mobileSolucionesLink = within(mobileDrawer).getByRole("link", {
          name: "Soluciones",
        });
        expect(mobileSolucionesLink).toHaveAttribute("aria-current", "page");
        expect(mobileSolucionesLink).toHaveClass("is-active");

        const sublinksContainer = mobileDrawer.querySelector(".mobile-sublinks");
        expect(sublinksContainer).not.toBeNull();
        for (const subLink of within(sublinksContainer as HTMLElement).getAllByRole("link")) {
          if (subLink.textContent?.trim() === activeSubLabel) {
            expect(subLink).toHaveAttribute("aria-current", "page");
            expect(subLink).toHaveClass("is-active");
          } else {
            expect(subLink).not.toHaveAttribute("aria-current");
            expect(subLink).not.toHaveClass("is-active");
          }
        }
      },
    );

    it("en /soluciones índice marca únicamente el enlace padre Soluciones sin marcar ningún subenlace (RF-11)", async () => {
      const user = userEvent.setup();
      mockUsePathname.mockReturnValue("/soluciones");
      render(<Navbar variant="subpage" />);

      const desktopNav = screen.getByRole("navigation", {
        name: /Navegación principal/i,
      });
      const solucionesLink = within(desktopNav).getByRole("link", {
        name: "Soluciones",
      });
      expect(solucionesLink).toHaveAttribute("aria-current", "page");

      await user.hover(solucionesLink);
      const dropdown = screen.getByRole("list", {
        name: /Submenú de Soluciones/i,
      });
      for (const subLink of within(dropdown).getAllByRole("link")) {
        expect(subLink).not.toHaveAttribute("aria-current");
        expect(subLink).not.toHaveClass("is-active");
      }

      setViewportWidth(360);
      fireEvent(window, new Event("resize"));
      await user.click(
        screen.getByRole("button", { name: /Abrir menú de navegación/i }),
      );
      const sublinksContainer = screen
        .getByRole("navigation", { name: /Menú móvil/i })
        .querySelector(".mobile-sublinks");
      for (const subLink of within(sublinksContainer as HTMLElement).getAllByRole("link")) {
        expect(subLink).not.toHaveAttribute("aria-current");
        expect(subLink).not.toHaveClass("is-active");
      }
    });

    it("al cambiar de una ruta de solución a otra cierra menús y actualiza aria-current='page' al nuevo subenlace manteniendo Soluciones activo (CL-3)", async () => {
      const user = userEvent.setup();
      mockUsePathname.mockReturnValue("/soluciones/on-grid");
      const { rerender } = render(<Navbar variant="hero" />);

      const desktopNav = screen.getByRole("navigation", {
        name: /Navegación principal/i,
      });
      const solucionesLink = within(desktopNav).getByRole("link", {
        name: "Soluciones",
      });

      await user.hover(solucionesLink);
      expect(solucionesLink).toHaveAttribute("aria-expanded", "true");
      expect(
        screen.getByRole("link", { name: /On-Grid/i }),
      ).toHaveAttribute("aria-current", "page");

      mockUsePathname.mockReturnValue("/soluciones/hibrido");
      rerender(<Navbar variant="hero" />);

      expect(solucionesLink).toHaveAttribute("aria-expanded", "false");
      expect(solucionesLink).toHaveAttribute("aria-current", "page");

      await user.unhover(solucionesLink);
      await user.hover(solucionesLink);
      const dropdown = screen.getByRole("list", {
        name: /Submenú de Soluciones/i,
      });
      expect(
        within(dropdown).getByRole("link", { name: /On-Grid/i }),
      ).not.toHaveAttribute("aria-current");
      expect(
        within(dropdown).getByRole("link", { name: /Híbrido/i }),
      ).toHaveAttribute("aria-current", "page");
    });
  });

  describe("morph de dos estados y tres superficies con umbral 40 px (RF-8, RF-9, CL-7)", () => {
    it("en Inicio transita deterministamente hero-overlay (scrollY < 40) -> dark-surface (40 <= scrollY < heroBottom) -> light-surface -> dark-surface -> hero-overlay", () => {
      const heroEl = document.createElement("section");
      heroEl.setAttribute("data-navbar-hero", "true");
      heroEl.getBoundingClientRect = () => makeRect(0, 820);
      document.body.appendChild(heroEl);

      let darkRectTop = 2400;
      let darkRectBottom = 3000;
      const darkEl = document.createElement("section");
      darkEl.setAttribute("data-navbar-dark-section", "true");
      darkEl.getBoundingClientRect = () =>
        makeRect(darkRectTop, darkRectBottom - darkRectTop);
      document.body.appendChild(darkEl);

      mockUsePathname.mockReturnValue("/");
      render(<Navbar />);

      const banner = screen.getByRole("banner");
      expect(banner).toHaveAttribute("data-surface", "hero-overlay");
      expect(banner).toHaveAttribute("data-pill", "false");

      // Justo antes del umbral de 40 px sigue en estado plano del HTML
      setScrollY(39);
      fireEvent.scroll(window);
      expect(banner).toHaveAttribute("data-surface", "hero-overlay");
      expect(banner).toHaveAttribute("data-pill", "false");

      // Al cruzar 40 px dentro del Hero muta a pastilla oscura glassmorphism
      setScrollY(40);
      fireEvent.scroll(window);
      expect(banner).toHaveAttribute("data-surface", "dark-surface");
      expect(banner).toHaveAttribute("data-pill", "true");

      // Aún sobre la fotografía Hero antes del umbral inferior (820 - 88 = 732)
      setScrollY(731);
      fireEvent.scroll(window);
      expect(banner).toHaveAttribute("data-surface", "dark-surface");
      expect(banner).toHaveAttribute("data-pill", "true");

      // Sobre secciones claras (#pilares, #proposito, etc.)
      setScrollY(850);
      fireEvent.scroll(window);
      expect(banner).toHaveAttribute("data-surface", "light-surface");
      expect(banner).toHaveAttribute("data-pill", "true");

      // Al solapar una banda oscura (#cobertura o Footer)
      darkRectTop = 36;
      darkRectBottom = 520;
      setScrollY(2600);
      fireEvent.scroll(window);
      expect(banner).toHaveAttribute("data-surface", "dark-surface");
      expect(banner).toHaveAttribute("data-pill", "true");

      // Al volver arriba (scrollY < 40 fuera de bloques oscuros) retorna al estado hero-overlay
      darkRectTop = 2400;
      darkRectBottom = 3000;
      setScrollY(12);
      fireEvent.scroll(window);
      expect(banner).toHaveAttribute("data-surface", "hero-overlay");
      expect(banner).toHaveAttribute("data-pill", "false");
    });

    it("en las subpáginas claras y en /tecnologias (portada blanca) arranca siempre como pastilla light-surface (data-pill='true') y pasa a dark-surface al solapar un bloque oscuro", () => {
      let darkRectTop = 1800;
      let darkRectBottom = 2400;
      const darkFooter = document.createElement("footer");
      darkFooter.setAttribute("data-navbar-dark-section", "true");
      darkFooter.getBoundingClientRect = () =>
        makeRect(darkRectTop, darkRectBottom - darkRectTop);
      document.body.appendChild(darkFooter);

      mockUsePathname.mockReturnValue("/soluciones");
      const { rerender } = render(<Navbar variant="subpage" />);

      for (const lightPath of [
        "/soluciones",
        "/tecnologias",
        "/tecnologias/",
        "/cotizador",
        "/financiamiento",
        "/nosotros",
      ]) {
        mockUsePathname.mockReturnValue(lightPath);
        rerender(<Navbar variant="subpage" />);
        const banner = screen.getByRole("banner");
        expect(banner).toHaveAttribute("data-surface", "light-surface");
        expect(banner).toHaveAttribute("data-pill", "true");
      }

      darkRectTop = 30;
      darkRectBottom = 500;
      setScrollY(1800);
      fireEvent.scroll(window);
      expect(screen.getByRole("banner")).toHaveAttribute(
        "data-surface",
        "dark-surface",
      );
      expect(screen.getByRole("banner")).toHaveAttribute("data-pill", "true");

      darkRectTop = 1600;
      darkRectBottom = 2200;
      setScrollY(0);
      fireEvent.scroll(window);
      expect(screen.getByRole("banner")).toHaveAttribute(
        "data-surface",
        "light-surface",
      );
      expect(screen.getByRole("banner")).toHaveAttribute("data-pill", "true");
    });

    it("renderiza inicialmente data-surface='hero-overlay' (sin parpadeo a light-surface) en / y las 3 subrutas dedicadas de soluciones, y light-surface en subpáginas claras y /tecnologias (RF-16, CL-2, Spec 013)", () => {
      for (const heroPath of [
        "/",
        "/soluciones/on-grid",
        "/soluciones/off-grid",
        "/soluciones/hibrido",
      ]) {
        mockUsePathname.mockReturnValue(heroPath);
        const html = renderToStaticMarkup(<Navbar variant="hero" />);
        expect(html).toContain('data-surface="hero-overlay"');
        expect(html).toContain('data-pill="false"');
      }

      for (const lightPath of [
        "/soluciones",
        "/tecnologias",
        "/cotizador",
        "/financiamiento",
        "/nosotros",
      ]) {
        mockUsePathname.mockReturnValue(lightPath);
        const html = renderToStaticMarkup(<Navbar variant="subpage" />);
        expect(html).toContain('data-surface="light-surface"');
        expect(html).toContain('data-pill="true"');
      }
    });

    it.each([
      "/soluciones/on-grid",
      "/soluciones/off-grid",
      "/soluciones/hibrido",
    ])(
      "en %s transita hero-overlay (scrollY < 40) -> dark-surface (40 <= scrollY < heroThreshold) -> light-surface -> dark-surface -> hero-overlay (RF-16, CL-2)",
      (solutionPath) => {
        const heroEl = document.createElement("section");
        heroEl.setAttribute("data-navbar-hero", "true");
        heroEl.getBoundingClientRect = () => makeRect(0, 820);
        document.body.appendChild(heroEl);

        let darkRectTop = 2400;
        let darkRectBottom = 3000;
        const darkFooter = document.createElement("footer");
        darkFooter.setAttribute("data-navbar-dark-section", "true");
        darkFooter.getBoundingClientRect = () =>
          makeRect(darkRectTop, darkRectBottom - darkRectTop);
        document.body.appendChild(darkFooter);

        mockUsePathname.mockReturnValue(solutionPath);
        render(<Navbar variant="hero" />);

        const banner = screen.getByRole("banner");
        expect(banner).toHaveAttribute("data-surface", "hero-overlay");
        expect(banner).toHaveAttribute("data-pill", "false");

        setScrollY(39);
        fireEvent.scroll(window);
        expect(banner).toHaveAttribute("data-surface", "hero-overlay");
        expect(banner).toHaveAttribute("data-pill", "false");

        setScrollY(40);
        fireEvent.scroll(window);
        expect(banner).toHaveAttribute("data-surface", "dark-surface");
        expect(banner).toHaveAttribute("data-pill", "true");

        setScrollY(731);
        fireEvent.scroll(window);
        expect(banner).toHaveAttribute("data-surface", "dark-surface");
        expect(banner).toHaveAttribute("data-pill", "true");

        setScrollY(732);
        fireEvent.scroll(window);
        expect(banner).toHaveAttribute("data-surface", "light-surface");
        expect(banner).toHaveAttribute("data-pill", "true");

        darkRectTop = 36;
        darkRectBottom = 520;
        setScrollY(2400);
        fireEvent.scroll(window);
        expect(banner).toHaveAttribute("data-surface", "dark-surface");
        expect(banner).toHaveAttribute("data-pill", "true");

        darkRectTop = 2400;
        darkRectBottom = 3000;
        setScrollY(10);
        fireEvent.scroll(window);
        expect(banner).toHaveAttribute("data-surface", "hero-overlay");
        expect(banner).toHaveAttribute("data-pill", "false");
      },
    );
  });

  describe("disparador único Soluciones y submenú con descripciones literales (RF-10, CL-6)", () => {
    it("renderiza Soluciones como un único enlace con chevron interno (sin botón hermano), abre las 3 opciones literales por hover y cierra al retirar el cursor", async () => {
      const user = userEvent.setup();
      render(<Navbar />);

      const desktopNav = screen.getByRole("navigation", {
        name: /Navegación principal/i,
      });
      // Sin botón hermano duplicado para abrir submenú
      expect(within(desktopNav).queryAllByRole("button")).toHaveLength(0);

      const solucionesLink = within(desktopNav).getByRole("link", {
        name: "Soluciones",
      });
      expect(solucionesLink).toHaveAttribute("href", "/soluciones/off-grid");
      expect(solucionesLink).toHaveAttribute("aria-haspopup", "true");
      expect(solucionesLink).toHaveAttribute("aria-expanded", "false");
      const chevron = solucionesLink.querySelector("svg.nav-chevron");
      expect(chevron).not.toBeNull();
      expect(chevron).toHaveAttribute("aria-hidden", "true");

      expect(screen.queryByText("On-Grid")).not.toBeInTheDocument();

      await user.hover(solucionesLink);
      expect(solucionesLink).toHaveAttribute("aria-expanded", "true");

      const dropdown = screen.getByRole("list", {
        name: /Submenú de Soluciones/i,
      });
      expect(dropdown).toHaveClass("dropdown-menu");

      const items = within(dropdown).getAllByRole("link");
      expect(items).toHaveLength(3);
      expect(
        items.map((el) => ({
          title: el.querySelector(".dropdown-item-title")?.textContent?.trim(),
          desc: el.querySelector(".dropdown-item-desc")?.textContent?.trim(),
          href: el.getAttribute("href"),
        })),
      ).toEqual([
        {
          title: "On-Grid",
          desc: "Conectado a la red para reducir tu cuenta mensual.",
          href: "/soluciones/on-grid",
        },
        {
          title: "Off-Grid",
          desc: "100% autónomo con baterías, sin depender de la red.",
          href: "/soluciones/off-grid",
        },
        {
          title: "Híbrido",
          desc: "Ahorro diario más respaldo automático ante cortes y sismos.",
          href: "/soluciones/hibrido",
        },
      ]);

      await user.unhover(solucionesLink);
      expect(solucionesLink).toHaveAttribute("aria-expanded", "false");
      expect(
        screen.queryByRole("list", { name: /Submenú de Soluciones/i }),
      ).not.toBeInTheDocument();
    });

    it("abre por foco/teclado, cierra con Escape devolviendo foco a Soluciones, y cierra al clicar una opción, clicar fuera, cambiar ruta o cruzar 860 px", async () => {
      const user = userEvent.setup();
      const { rerender } = render(
        <div>
          <Navbar />
          <button type="button">Contenido externo</button>
        </div>,
      );

      const solucionesLink = screen.getByRole("link", { name: "Soluciones" });

      // Foco por teclado (Tab hacia Soluciones) abre el desplegable (:focus-within)
      await user.tab();
      await user.tab();
      expect(solucionesLink).toHaveFocus();
      expect(solucionesLink).toHaveAttribute("aria-expanded", "true");
      expect(
        screen.getByRole("list", { name: /Submenú de Soluciones/i }),
      ).toBeInTheDocument();

      // Escape cierra devolviendo foco a Soluciones sin reabrir
      await user.keyboard("{Escape}");
      expect(solucionesLink).toHaveAttribute("aria-expanded", "false");
      expect(
        screen.queryByRole("list", { name: /Submenú de Soluciones/i }),
      ).not.toBeInTheDocument();
      expect(solucionesLink).toHaveFocus();

      // ArrowDown reabre el desplegable desde Soluciones enfocado y mueve foco a On-Grid
      await user.keyboard("{ArrowDown}");
      expect(solucionesLink).toHaveAttribute("aria-expanded", "true");
      expect(screen.getByRole("link", { name: /On-Grid/i })).toHaveFocus();

      // Escape desde un ítem interno cierra y devuelve foco a Soluciones sin reabrir
      await user.keyboard("{Escape}");
      expect(solucionesLink).toHaveAttribute("aria-expanded", "false");
      expect(solucionesLink).toHaveFocus();

      // Reabrir y seleccionar una subopción cierra el desplegable
      await user.keyboard("{ArrowDown}");
      await user.click(screen.getByRole("link", { name: /Híbrido/i }));
      expect(solucionesLink).toHaveAttribute("aria-expanded", "false");

      // Clic fuera cierra
      await user.hover(solucionesLink);
      expect(solucionesLink).toHaveAttribute("aria-expanded", "true");
      await user.click(
        screen.getByRole("button", { name: "Contenido externo" }),
      );
      expect(solucionesLink).toHaveAttribute("aria-expanded", "false");

      // Cambio de ruta cierra
      await user.hover(solucionesLink);
      expect(solucionesLink).toHaveAttribute("aria-expanded", "true");
      mockUsePathname.mockReturnValue("/nosotros");
      rerender(
        <div>
          <Navbar />
          <button type="button">Contenido externo</button>
        </div>,
      );
      expect(solucionesLink).toHaveAttribute("aria-expanded", "false");

      // Cruzar 860 px cierra
      await user.unhover(solucionesLink);
      await user.hover(solucionesLink);
      expect(solucionesLink).toHaveAttribute("aria-expanded", "true");
      setViewportWidth(860);
      fireEvent(window, new Event("resize"));
      expect(solucionesLink).toHaveAttribute("aria-expanded", "false");
    });
  });

  describe("enlace activo Tecnologías hacia /tecnologias (Spec 013 — RF-1)", () => {
    it("renderiza Tecnologías como enlace navegable hacia /tecnologias sin aria-disabled, marca aria-current='page' en /tecnologias y cierra el menú móvil al pulsar", async () => {
      const user = userEvent.setup();
      mockUsePathname.mockReturnValue("/tecnologias");
      render(<Navbar variant="subpage" />);

      const banner = screen.getByRole("banner");
      expect(banner).toHaveAttribute("data-surface", "light-surface");
      expect(banner).toHaveAttribute("data-pill", "true");

      const desktopNav = screen.getByRole("navigation", {
        name: /Navegación principal/i,
      });
      const desktopTech = within(desktopNav).getByRole("link", {
        name: "Tecnologías",
      });

      expect(desktopTech).toHaveAttribute("href", "/tecnologias");
      expect(desktopTech).not.toHaveAttribute("aria-disabled");
      expect(desktopTech).not.toHaveAttribute("title");
      expect(desktopTech).toHaveAttribute("aria-current", "page");
      expect(desktopTech).toHaveClass("is-active");

      // En el cajón móvil también es navegable, activo y cierra el drawer al hacer clic
      setViewportWidth(360);
      fireEvent(window, new Event("resize"));
      const toggleBtn = screen.getByRole("button", {
        name: /Abrir menú de navegación/i,
      });
      await user.click(toggleBtn);

      const mobileDrawer = screen.getByRole("navigation", {
        name: /Menú móvil/i,
      });
      const mobileTech = within(mobileDrawer).getByRole("link", {
        name: "Tecnologías",
      });
      expect(mobileTech).toHaveAttribute("href", "/tecnologias");
      expect(mobileTech).not.toHaveAttribute("aria-disabled");
      expect(mobileTech).not.toHaveAttribute("title");
      expect(mobileTech).toHaveAttribute("aria-current", "page");
      expect(mobileTech).toHaveClass("is-active");

      await user.click(mobileTech);
      expect(
        screen.queryByRole("navigation", { name: /Menú móvil/i }),
      ).not.toBeInTheDocument();
    });
  });

  describe("cajón móvil .mobile-drawer fiel al HTML y cierres automáticos (RF-12, CL-6, CL-8)", () => {
    it("despliega .mobile-drawer con Soluciones + .mobile-sublinks + Tecnologías + Financiamiento + Nosotros sin título 'Navegación' ni botón 'Cerrar' interno", async () => {
      setViewportWidth(360);
      const user = userEvent.setup();
      render(<Navbar />);

      expect(
        screen.getByRole("link", { name: "Panelios — Inicio" }),
      ).toBeInTheDocument();
      expect(screen.getByRole("link", { name: "Cotizar" })).toBeInTheDocument();

      const menuToggle = screen.getByRole("button", {
        name: /Abrir menú de navegación/i,
      });
      expect(menuToggle).toHaveClass("menu-toggle");
      expect(menuToggle).toHaveAttribute("aria-expanded", "false");

      await user.click(menuToggle);
      expect(menuToggle).toHaveAttribute("aria-expanded", "true");
      expect(menuToggle).toHaveAttribute(
        "aria-label",
        "Cerrar menú de navegación",
      );

      const drawer = screen.getByRole("navigation", { name: /Menú móvil/i });
      expect(drawer).toHaveClass("mobile-drawer", "open");

      // Sin encabezado "Navegación" ni botón "Cerrar" duplicado dentro del cajón
      expect(within(drawer).queryByText("Navegación")).toBeNull();
      expect(within(drawer).queryAllByRole("button")).toHaveLength(0);

      // Enlaces exactos y .mobile-sublinks inmediatamente bajo Soluciones
      const sublinksContainer = drawer.querySelector(".mobile-sublinks");
      expect(sublinksContainer).not.toBeNull();
      const sublinks = within(sublinksContainer as HTMLElement).getAllByRole(
        "link",
      );
      expect(sublinks.map((el) => el.textContent?.trim())).toEqual([
        "On-Grid",
        "Off-Grid",
        "Híbrido",
      ]);
      expect(sublinks.map((el) => el.getAttribute("href"))).toEqual([
        "/soluciones/on-grid",
        "/soluciones/off-grid",
        "/soluciones/hibrido",
      ]);

      // En Inicio (/), Spec 009 RF-1 extiende el cajón móvil con "Ingresar" (/ingresar)
      const allDrawerLinks = within(drawer).getAllByRole("link");
      expect(allDrawerLinks.map((el) => el.textContent?.trim())).toEqual([
        "Soluciones",
        "On-Grid",
        "Off-Grid",
        "Híbrido",
        "Tecnologías",
        "Financiamiento",
        "Nosotros",
        "Postventa",
        "Ingresar",
      ]);

      // Alternar el mismo botón hamburguesa cierra el drawer
      await user.click(menuToggle);
      expect(
        screen.queryByRole("navigation", { name: /Menú móvil/i }),
      ).not.toBeInTheDocument();
      expect(menuToggle).toHaveAttribute("aria-expanded", "false");
    });

    it("cierra .mobile-drawer con Escape devolviendo foco, al pulsar un enlace navegante, al cambiar de ruta y al cruzar 860 px hacia escritorio", async () => {
      setViewportWidth(375);
      mockUsePathname.mockReturnValue("/financiamiento");
      const user = userEvent.setup();
      const { rerender } = render(<Navbar />);

      const menuToggle = screen.getByRole("button", {
        name: /Abrir menú de navegación/i,
      });

      // Escape cierra y devuelve foco al botón hamburguesa
      await user.click(menuToggle);
      expect(
        screen.getByRole("navigation", { name: /Menú móvil/i }),
      ).toBeInTheDocument();
      await user.keyboard("{Escape}");
      expect(
        screen.queryByRole("navigation", { name: /Menú móvil/i }),
      ).not.toBeInTheDocument();
      expect(menuToggle).toHaveFocus();

      // Seleccionar un enlace navegante cierra el drawer
      await user.click(menuToggle);
      const drawer = screen.getByRole("navigation", { name: /Menú móvil/i });
      await user.click(
        within(drawer).getByRole("link", { name: "Financiamiento" }),
      );
      expect(
        screen.queryByRole("navigation", { name: /Menú móvil/i }),
      ).not.toBeInTheDocument();

      // Cambio de ruta cierra el drawer
      await user.click(menuToggle);
      expect(
        screen.getByRole("navigation", { name: /Menú móvil/i }),
      ).toBeInTheDocument();
      mockUsePathname.mockReturnValue("/nosotros");
      rerender(<Navbar />);
      expect(
        screen.queryByRole("navigation", { name: /Menú móvil/i }),
      ).not.toBeInTheDocument();

      // Redimensionar cruzando 860 px (375 -> 861) cierra el drawer
      await user.click(menuToggle);
      expect(
        screen.getByRole("navigation", { name: /Menú móvil/i }),
      ).toBeInTheDocument();
      setViewportWidth(861);
      fireEvent(window, new Event("resize"));
      expect(
        screen.queryByRole("navigation", { name: /Menú móvil/i }),
      ).not.toBeInTheDocument();
    });
  });

  describe("limpieza de listeners al desmontar (RNF-4)", () => {
    it("remueve listeners de scroll y resize al desmontar sin errores", () => {
      const removeWindowListener = vi.spyOn(window, "removeEventListener");
      const { unmount } = render(<Navbar />);

      unmount();

      expect(removeWindowListener).toHaveBeenCalledWith(
        "scroll",
        expect.any(Function),
      );
      expect(removeWindowListener).toHaveBeenCalledWith(
        "resize",
        expect.any(Function),
      );
      removeWindowListener.mockRestore();
    });
  });

  describe("contrato CSS en navbar.css y auditoría de marca/paleta (RF-8 a RF-14, RF-17, RNF-1 a RNF-3, CL-2, CL-5, CL-8)", () => {
    it("cumple 1:1 el estado hero-overlay del HTML, la pastilla glassmorphism light/dark, @supports not, breakpoints 860/560 px, reduced-motion y 0 referencias heredadas", () => {
      const cssPath = path.resolve(process.cwd(), "src/components/navbar.css");
      const tsxPath = path.resolve(process.cwd(), "src/components/Navbar.tsx");
      expect(fs.existsSync(cssPath)).toBe(true);

      const css = fs.readFileSync(cssPath, "utf-8");
      const tsx = fs.readFileSync(tsxPath, "utf-8");

      // Cero referencias a Solar Wave o brand-icon.png
      expect(css).not.toMatch(/solar\s*wave/i);
      expect(tsx).not.toMatch(/solar\s*wave/i);
      expect(css).not.toContain("brand-icon.png");
      expect(tsx).not.toContain("brand-icon.png");

      // Estado hero-overlay exacto al HTML entregado
      expect(css).toMatch(/position:\s*fixed/);
      expect(css).toMatch(/hero-overlay/);
      expect(css).toMatch(/max-width:\s*1260px/);
      expect(css).toMatch(/padding:\s*22px\s+clamp\(20px,\s*4vw,\s*48px\)/);
      expect(css).toMatch(/letter-spacing:\s*0\.22em/);
      expect(css).toMatch(/font-weight:\s*450/);
      expect(css).toMatch(/rgba\(\s*10,\s*18,\s*32,\s*0\.90?\s*\)/);
      expect(css).toMatch(/rgba\(\s*11,\s*21,\s*38,\s*0\.94\s*\)/);

      // Estado pastilla flotante glassmorphism (light-surface & dark-surface)
      expect(css).toMatch(/light-surface/);
      expect(css).toMatch(/dark-surface/);
      expect(css).toMatch(/top:\s*16px/);
      expect(css).toMatch(/min\(1160px,\s*calc\(100%\s*-\s*24px\)\)/);
      expect(css).toMatch(/border-radius:\s*999px/);
      expect(css).toMatch(/backdrop-filter:\s*blur\(20px\)\s+saturate\(160%\)/);
      expect(css).toMatch(/-webkit-backdrop-filter:\s*blur\(20px\)\s+saturate\(160%\)/);

      // Valores exactos de light-surface y dark-surface
      expect(css).toMatch(/rgba\(\s*255,\s*255,\s*255,\s*0\.72\s*\)/);
      expect(css).toMatch(/rgba\(\s*182,\s*194,\s*204,\s*0\.65\s*\)/);
      expect(css).toMatch(/rgba\(\s*255,\s*255,\s*255,\s*0\.96\s*\)/);
      expect(css).toMatch(/rgba\(\s*182,\s*194,\s*204,\s*0\.75\s*\)/);
      expect(css).toMatch(/#0b1526/i);
      expect(css).toMatch(/#85ced1/i);
      expect(css).toMatch(/#9edcdf/i);
      expect(css).toMatch(/#04262b/i);
      expect(css).toMatch(/rgba\(\s*11,\s*21,\s*38,\s*0\.56\s*\)/);
      expect(css).toMatch(/rgba\(\s*255,\s*255,\s*255,\s*0\.16\s*\)/);
      expect(css).toMatch(/rgba\(\s*255,\s*255,\s*255,\s*0\.90?\s*\)/);
      expect(css).toMatch(/rgba\(\s*255,\s*255,\s*255,\s*0\.14\s*\)/);
      expect(css).toMatch(/rgba\(\s*255,\s*255,\s*255,\s*0\.34\s*\)/);

      // Sin reglas huérfanas de placeholder aria-disabled tras activar /tecnologias (Spec 013 RF-1)
      expect(css).not.toMatch(/aria-disabled="true"/);
      expect(css).toMatch(/z-index:\s*100/);

      // Respaldo @supports not (backdrop-filter: blur(1px)) (CL-5)
      const fallbackMatch = css.match(
        /@supports\s+not\s*\([\s\S]*?backdrop-filter:\s*blur\(1px\)[\s\S]*?\)\s*\{[\s\S]*?\n\}/,
      );
      expect(fallbackMatch).not.toBeNull();
      const fallbackBlock = fallbackMatch?.[0] ?? "";
      expect(fallbackBlock).toMatch(/rgba\(\s*11,\s*21,\s*38,\s*0\.9[4-9]\s*\)/);
      expect(fallbackBlock).toMatch(/rgba\(\s*255,\s*255,\s*255,\s*0\.9[4-9]\s*\)/);

      // Accesibilidad, breakpoints 860/560 px y movimiento reducido
      expect(css).toMatch(/:focus-visible/);
      expect(css).toMatch(/@media\s*\(max-width:\s*860px\)/);
      expect(css).toMatch(/@media\s*\(max-width:\s*560px\)/);
      expect(css).toMatch(/@media\s*\(prefers-reduced-motion:\s*reduce\)/);

      // Auditoría cero colores retirados (RNF-3)
      expect(findRetiredPaletteMatches(css)).toEqual([]);
      expect(findRetiredPaletteMatches(tsx)).toEqual([]);
    });

    it("limita el alto del .mobile-drawer al viewport con desplazamiento interno acotado (RNF-2, CL-8)", () => {
      const cssPath = path.resolve(process.cwd(), "src/components/navbar.css");
      const css = fs.readFileSync(cssPath, "utf-8");

      const mobileDrawerRule = css.match(
        /(?:^|\r?\n)\.sw-navbar\s+\.mobile-drawer\s*\{[^}]*\}/,
      );
      expect(mobileDrawerRule).not.toBeNull();
      const ruleBody = mobileDrawerRule?.[0] ?? "";

      expect(ruleBody).toMatch(/max-height:\s*calc\(100vh\s*-\s*\d+px\)/);
      expect(ruleBody).toMatch(/max-height:\s*calc\(100dvh\s*-\s*\d+px\)/);
      expect(ruleBody).toMatch(/overflow-y:\s*auto/);
      expect(ruleBody).toMatch(/overscroll-behavior:\s*contain/);
    });

    it("calibra las micro-interacciones hover de enlaces (200ms) y botón CTA Cotizar (220ms + translateY(-2px)) con cubic-bezier(0.44, 0, 0.56, 1) y reduced-motion (Spec 015 — RF-8, RF-12)", () => {
      const cssPath = path.resolve(process.cwd(), "src/components/navbar.css");
      const css = fs.readFileSync(cssPath, "utf-8");

      const navLinksRule = css.match(
        /(?:^|\r?\n)\.sw-navbar\s+\.nav-links\s+a\s*\{[^}]*\}/,
      );
      expect(navLinksRule?.[0] ?? "").toMatch(
        /transition:\s*color\s+200ms\s+cubic-bezier\(0\.44,\s*0,\s*0\.56,\s*1\)/,
      );

      const mobileLinksRule = css.match(
        /(?:^|\r?\n)\.sw-navbar\s+\.mobile-drawer\s+a\s*\{[^}]*\}/,
      );
      expect(mobileLinksRule?.[0] ?? "").toMatch(
        /transition:\s*color\s+200ms\s+cubic-bezier\(0\.44,\s*0,\s*0\.56,\s*1\)/,
      );

      const navCtaRule = css.match(
        /(?:^|\r?\n)\.sw-navbar\s+\.nav-cta\s*\{[^}]*\}/,
      );
      expect(navCtaRule?.[0] ?? "").toMatch(
        /transform\s+220ms\s+cubic-bezier\(0\.44,\s*0,\s*0\.56,\s*1\)/,
      );
      expect(navCtaRule?.[0] ?? "").toMatch(
        /background-color\s+220ms\s+cubic-bezier\(0\.44,\s*0,\s*0\.56,\s*1\)/,
      );

      const navCtaHoverRule = css.match(
        /(?:^|\r?\n)\.sw-navbar\s+\.nav-cta:hover\s*\{[^}]*\}/,
      );
      expect(navCtaHoverRule?.[0] ?? "").toMatch(
        /transform:\s*translateY\(-2px\)/,
      );

      const reducedMatch = css.match(
        /@media\s*\(prefers-reduced-motion:\s*reduce\)\s*\{[\s\S]*?\n\}/,
      );
      expect(reducedMatch?.[0] ?? "").toMatch(
        /\.sw-navbar\s+\.nav-cta:hover\s*\{[\s\S]*?transform:\s*none/,
      );
    });
  });

  describe("botón Ingresar exclusivo en Inicio '/' (Spec 009 — RF-1, RNF-1, RNF-3, RNF-4)", () => {
    it("en '/' renderiza el enlace 'Ingresar' (/ingresar) junto a 'Cotizar' en .nav-actions y dentro de .mobile-drawer", async () => {
      mockUsePathname.mockReturnValue("/");
      const user = userEvent.setup();
      const { container } = render(<Navbar variant="hero" />);

      const desktopNav = screen.getByRole("navigation", {
        name: /Navegación principal/i,
      });
      // No contamina los 4 enlaces del <nav> principal
      expect(within(desktopNav).queryByRole("link", { name: "Ingresar" })).toBeNull();

      const actions = container.querySelector<HTMLElement>(".nav-actions");
      expect(actions).not.toBeNull();
      const actionLinks = within(actions!).getAllByRole("link");
      expect(actionLinks.map((el) => el.textContent?.trim())).toEqual([
        "Ingresar",
        "Cotizar",
      ]);
      expect(actionLinks[0]).toHaveAttribute("href", "/ingresar");
      expect(actionLinks[0]).toHaveClass("nav-login-btn");

      // En móvil (<= 860 px) aparece dentro de .mobile-drawer y cierra el menú al pulsar
      setViewportWidth(360);
      fireEvent(window, new Event("resize"));
      await user.click(
        screen.getByRole("button", { name: /Abrir menú de navegación/i }),
      );
      const drawer = screen.getByRole("navigation", { name: /Menú móvil/i });
      const drawerLogin = within(drawer).getByRole("link", { name: "Ingresar" });
      expect(drawerLogin).toHaveAttribute("href", "/ingresar");

      await user.click(drawerLogin);
      expect(
        screen.queryByRole("navigation", { name: /Menú móvil/i }),
      ).not.toBeInTheDocument();
    });

    it.each([
      "/soluciones",
      "/soluciones/on-grid",
      "/soluciones/off-grid",
      "/soluciones/hibrido",
      "/tecnologias",
      "/financiamiento",
      "/nosotros",
      "/cotizador",
    ])(
      "oculta completamente 'Ingresar' en %s tanto en .nav-actions como en .mobile-drawer",
      async (route) => {
        mockUsePathname.mockReturnValue(route);
        const user = userEvent.setup();
        render(<Navbar />);

        expect(screen.queryByRole("link", { name: "Ingresar" })).toBeNull();

        setViewportWidth(360);
        fireEvent(window, new Event("resize"));
        await user.click(
          screen.getByRole("button", { name: /Abrir menú de navegación/i }),
        );
        const drawer = screen.getByRole("navigation", { name: /Menú móvil/i });
        expect(within(drawer).queryByRole("link", { name: "Ingresar" })).toBeNull();
      },
    );

    it("oculta .nav-login-btn en barra en <= 860 px y respeta paleta Platino & Aqua Volt + objetivo táctil >= 44 px", () => {
      const css = fs.readFileSync(
        path.resolve(process.cwd(), "src/components/navbar.css"),
        "utf-8",
      );

      expect(css).toMatch(/\.sw-navbar\s+\.nav-login-btn\s*\{[\s\S]*?min-height:\s*44px/);
      expect(css).toMatch(
        /@media\s*\(max-width:\s*860px\)[\s\S]*?\.sw-navbar\s+\.nav-login-btn[\s\S]*?display:\s*none/,
      );
      expect(css).toMatch(/--pnl-login-border:\s*#64748b/i);
      expect(findRetiredPaletteMatches(css)).toEqual([]);
    });
  });
});
