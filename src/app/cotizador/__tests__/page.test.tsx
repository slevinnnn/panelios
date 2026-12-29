import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import React from "react";
import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import CotizadorPage, { dynamic, metadata } from "@/app/cotizador/page";
import { createDefaultPlatformConfig } from "@/lib/admin-config-logic";

vi.mock("next/navigation", () => ({
  usePathname: () => "/cotizador",
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("next/script", () => ({
  default: ({
    src,
    strategy,
  }: {
    src?: string;
    strategy?: string;
    onLoad?: () => void;
  }) => (
    <div
      data-testid="next-script"
      data-src={src}
      data-strategy={strategy}
      hidden
    />
  ),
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

describe("src/app/cotizador/page.tsx — Server Component, metadata y retiro de RoofMapPicker (T5)", () => {
  it("exporta metadata literal con título PANELIOS y descripción de marca Panelios sin Solar Wave (RF-2.1)", () => {
    expect(metadata).toBeDefined();
    expect(metadata.title).toBe("PANELIOS — Cotizador Solar Interactivo");
    expect(metadata.description).toBe(
      "Configura tu casa solar Panelios paso a paso con vista 2.5D en vivo, ubicación satelital y cálculo estimado inmediato en CLP.",
    );
    expect(String(metadata.description)).toContain("Panelios");
    expect(String(metadata.description)).not.toMatch(/solar\s*wave/i);
  });

  it("renderiza <CotizadorPage /> montando .panelios-cotizador-root + .app-shell sin Navbar ni Footer externos (RF-2)", async () => {
    const { container } = render(await CotizadorPage());

    const root = container.querySelector(".panelios-cotizador-root");
    expect(root).not.toBeNull();
    expect(root?.querySelector(".app-shell")).not.toBeNull();

    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "¿Cuál es tu relación con la propiedad?",
      }),
    ).toBeInTheDocument();

    expect(container.querySelector("nav")).toBeNull();
    expect(container.querySelector("footer")).toBeNull();
    expect(container.querySelector(".subpage-shell")).toBeNull();
  });

  it("retira src/components/RoofMapPicker.tsx del disco y deja page.tsx como Server Component limpio sin restos heredados (RF-1, RF-2.1)", () => {
    const roofMapPickerPath = path.resolve(
      process.cwd(),
      "src/components/RoofMapPicker.tsx",
    );
    expect(fs.existsSync(roofMapPickerPath)).toBe(false);

    const pageSource = fs.readFileSync(
      path.resolve(process.cwd(), "src/app/cotizador/page.tsx"),
      "utf-8",
    );

    expect(pageSource).not.toMatch(/["']use client["']/);
    expect(pageSource).not.toContain("RoofMapPicker");
    expect(pageSource).not.toContain("Navbar");
    expect(pageSource).not.toContain("Footer");
    expect(pageSource).not.toContain("680000");
    expect(pageSource).toContain("./cotizador.css");
    expect(pageSource).toContain("CotizadorInteractivo");
  });

  describe("sincronización en vivo desde disco en Server Component (Spec 009 T5 — RF-28, RF-29)", () => {
    const previousDataDir = process.env.PANELIOS_DATA_DIR;
    let tempDir: string | null = null;

    afterEach(() => {
      if (previousDataDir === undefined) {
        delete process.env.PANELIOS_DATA_DIR;
      } else {
        process.env.PANELIOS_DATA_DIR = previousDataDir;
      }
      if (tempDir && fs.existsSync(tempDir)) {
        fs.rmSync(tempDir, { recursive: true, force: true });
        tempDir = null;
      }
    });

    it("exporta dynamic = 'force-dynamic' y lee switches persistidos en PANELIOS_DATA_DIR", async () => {
      expect(dynamic).toBe("force-dynamic");

      tempDir = fs.mkdtempSync(path.join(os.tmpdir(), "panelios-cotizador-page-"));
      process.env.PANELIOS_DATA_DIR = tempDir;

      const config = createDefaultPlatformConfig();
      config.switches.cotizadorActive = false;
      fs.writeFileSync(
        path.join(tempDir, "admin-platform.json"),
        JSON.stringify(config, null, 2),
        "utf8",
      );

      const { container } = render(await CotizadorPage());
      expect(
        container.querySelector('[data-maintenance-screen="cotizador-paused"]'),
      ).not.toBeNull();
      expect(
        screen.getByRole("link", { name: /Volver al inicio/i }),
      ).toHaveAttribute("href", "/");
    });
  });
});
