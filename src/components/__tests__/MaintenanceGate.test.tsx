import fs from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { act, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MaintenanceGate } from "@/components/MaintenanceGate";
import { MaintenanceScreen } from "@/components/MaintenanceScreen";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";

const mockUsePathname = vi.fn<() => string | null>();

vi.mock("next/navigation", () => ({
  usePathname: () => mockUsePathname(),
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

describe("MaintenanceGate y MaintenanceScreen (Spec 009 T5 — RF-29, RNF-1, RNF-3, RNF-4, CL-6)", () => {
  beforeEach(() => {
    mockUsePathname.mockReturnValue("/");
  });

  afterEach(() => {
    vi.clearAllMocks();
  });

  it("permite el contenido público cuando initialMaintenanceMode es false", () => {
    for (const route of [
      "/",
      "/soluciones",
      "/soluciones/on-grid",
      "/financiamiento",
      "/nosotros",
      "/cotizador",
    ]) {
      mockUsePathname.mockReturnValue(route);
      const { unmount } = render(
        <MaintenanceGate initialMaintenanceMode={false}>
          <div data-testid="public-child">Contenido público</div>
        </MaintenanceGate>,
      );

      expect(screen.getByTestId("public-child")).toBeInTheDocument();
      expect(
        screen.queryByRole("heading", { name: /mantención/i }),
      ).toBeNull();
      unmount();
    }
  });

  it.each([
    "/",
    "/soluciones",
    "/soluciones/on-grid",
    "/soluciones/off-grid",
    "/soluciones/hibrido",
    "/financiamiento",
    "/nosotros",
    "/cotizador",
  ])(
    "cuando initialMaintenanceMode es true pausa la ruta pública %s en SSR y cliente con PaneliosLogo 3A y un único h1 sin exponer children",
    (route) => {
      mockUsePathname.mockReturnValue(route);

      const ssrHtml = renderToStaticMarkup(
        <MaintenanceGate initialMaintenanceMode={true}>
          <div data-testid="public-child">Contenido público oculto</div>
        </MaintenanceGate>,
      );
      expect(ssrHtml).toContain('data-maintenance-screen="maintenance"');
      expect(ssrHtml).not.toContain("Contenido público oculto");

      const { container } = render(
        <MaintenanceGate initialMaintenanceMode={true}>
          <div data-testid="public-child">Contenido público oculto</div>
        </MaintenanceGate>,
      );

      expect(screen.queryByTestId("public-child")).toBeNull();
      expect(
        container.querySelector('[data-maintenance-screen="maintenance"]'),
      ).not.toBeNull();

      const headings = screen.getAllByRole("heading", { level: 1 });
      expect(headings).toHaveLength(1);
      expect(headings[0].textContent).toMatch(/mantención/i);

      const svg = container.querySelector("svg");
      expect(svg).not.toBeNull();
      expect(svg?.getAttribute("viewBox")).toBe("0 0 120 74");
      expect(svg?.querySelectorAll("polygon")).toHaveLength(11);
      expect(container.textContent).toContain("PANELIOS");
      expect(container.textContent).not.toMatch(/solar\s*wave/i);
    },
  );

  it.each([
    "/ingresar",
    "/administrador",
    "/administrador/cotizaciones",
    "/admin",
    "/admin/resumen",
  ])(
    "cuando initialMaintenanceMode es true mantiene abierta la ruta administrativa %s (RF-29.3, CL-6)",
    (adminRoute) => {
      mockUsePathname.mockReturnValue(adminRoute);

      const { container } = render(
        <MaintenanceGate initialMaintenanceMode={true}>
          <div data-testid="admin-child">Ruta privada operativa</div>
        </MaintenanceGate>,
      );

      expect(screen.getByTestId("admin-child")).toBeInTheDocument();
      expect(container.querySelector("[data-maintenance-screen]")).toBeNull();
    },
  );

  it("reacciona en vivo al evento panelios:platform-config-updated y a cambios de initialMaintenanceMode", () => {
    mockUsePathname.mockReturnValue("/");

    const { rerender } = render(
      <MaintenanceGate initialMaintenanceMode={false}>
        <div data-testid="public-child">Sitio activo</div>
      </MaintenanceGate>,
    );

    expect(screen.getByTestId("public-child")).toBeInTheDocument();

    // Actualización en vivo por evento custom
    act(() => {
      window.dispatchEvent(
        new CustomEvent("panelios:platform-config-updated", {
          detail: { maintenanceMode: true },
        }),
      );
    });
    expect(screen.queryByTestId("public-child")).toBeNull();
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(
      /mantención/i,
    );

    act(() => {
      window.dispatchEvent(
        new CustomEvent("panelios:platform-config-updated", {
          detail: { maintenanceMode: false },
        }),
      );
    });
    expect(screen.getByTestId("public-child")).toBeInTheDocument();

    // Actualización por cambio de prop del Server Component
    rerender(
      <MaintenanceGate initialMaintenanceMode={true}>
        <div data-testid="public-child">Sitio activo</div>
      </MaintenanceGate>,
    );
    expect(screen.queryByTestId("public-child")).toBeNull();

    rerender(
      <MaintenanceGate initialMaintenanceMode={false}>
        <div data-testid="public-child">Sitio activo</div>
      </MaintenanceGate>,
    );
    expect(screen.getByTestId("public-child")).toBeInTheDocument();
  });

  it("MaintenanceScreen variant='cotizador-paused' muestra aviso claro de pausa con Logo Helios 3A y enlace de regreso a '/' (RF-29.1)", () => {
    const { container } = render(
      <MaintenanceScreen variant="cotizador-paused" />,
    );

    expect(
      container.querySelector('[data-maintenance-screen="cotizador-paused"]'),
    ).not.toBeNull();
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(h1.textContent).toMatch(/pausado/i);

    const homeLink = screen.getByRole("link", { name: /Volver al inicio/i });
    expect(homeLink).toHaveAttribute("href", "/");

    const svg = container.querySelector("svg");
    expect(svg?.querySelectorAll("polygon")).toHaveLength(11);
    expect(container.textContent).toContain("PANELIOS");
  });

  it("cumple paleta Platino & Aqua Volt (0 colores retirados, Logo 3A #0b1526, foco visible, >= 44 px, sin kickers uppercase) e integra layout.tsx preservando PageTransitionProvider", () => {
    const css = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/maintenance-screen.css"),
      "utf-8",
    );
    const screenTsx = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/MaintenanceScreen.tsx"),
      "utf-8",
    );
    const gateTsx = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/MaintenanceGate.tsx"),
      "utf-8",
    );
    const layoutTsx = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/layout.tsx"),
      "utf-8",
    );

    expect(findRetiredPaletteMatches(css)).toEqual([]);
    expect(findRetiredPaletteMatches(screenTsx)).toEqual([]);
    expect(findRetiredPaletteMatches(gateTsx)).toEqual([]);

    expect(css).toMatch(/#edf1f4/i);
    expect(css).toMatch(/#ffffff/i);
    expect(css).toMatch(/#0b1526/i);
    expect(css).toMatch(/#b6c2cc/i);
    expect(css).toMatch(/#2a7d81/i);
    expect(css).toMatch(/:focus-visible/);
    expect(css).toMatch(/min-height:\s*44px/);
    expect(css).not.toMatch(/text-transform:\s*uppercase/i);

    // layout.tsx mantiene PageTransitionProvider intacto y envuelve children con MaintenanceGate
    expect(layoutTsx).toMatch(/export\s+const\s+dynamic\s*=\s*["']force-dynamic["']/);
    expect(layoutTsx).toContain("<PageTransitionProvider>");
    expect(layoutTsx).toContain("<MaintenanceGate");
    expect(layoutTsx).toContain("readPlatformConfigSync");
  });
});
