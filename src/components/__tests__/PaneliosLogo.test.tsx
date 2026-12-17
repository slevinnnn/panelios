import fs from "node:fs";
import path from "node:path";
import React from "react";
import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { PaneliosLogo } from "@/components/PaneliosLogo";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";

const EXPECTED_HELIOS_POLYGONS = [
  // 7 Geometric Faceted Helios Crown Rays
  "56,36 53,12 60,2 67,12 64,36",
  "48,38 34,19 37,8 48,14 53,36",
  "72,38 86,19 83,8 72,14 67,36",
  "42,43 20,31 19,21 31,22 46,39",
  "78,43 100,31 101,21 89,22 74,39",
  "39,50 11,48 18,40 40,45",
  "81,50 109,48 102,40 80,45",
  // 4 Horizontal Solar Panel Bar Segments
  "8,55 34,55 30,70 2,70",
  "38,55 58,55 58,70 34,70",
  "62,55 82,55 86,70 62,70",
  "86,55 112,55 118,70 90,70",
] as const;

const EXPECTED_HERO_SLIDE_BYTES = [
  { file: "slide-1.webp", expectedBytes: 65998 },
  { file: "slide-2.webp", expectedBytes: 101184 },
  { file: "slide-3.webp", expectedBytes: 112464 },
  { file: "slide-4.webp", expectedBytes: 70742 },
  { file: "slide-5.webp", expectedBytes: 52924 },
  { file: "slide-6.webp", expectedBytes: 123680 },
] as const;

describe("PaneliosLogo (RF-14, RNF-1)", () => {
  it("renderiza el SVG vectorial Helios con viewBox 0 0 120 74, fill currentColor, aria-hidden='true' y exactamente 11 polígonos literales", () => {
    const { container } = render(<PaneliosLogo />);
    const svg = container.querySelector("svg");

    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute("viewBox", "0 0 120 74");
    expect(svg).toHaveAttribute("fill", "currentColor");
    expect(svg).toHaveAttribute("aria-hidden", "true");
    expect(svg).toHaveAttribute("focusable", "false");
    expect(svg).toHaveAttribute("width", "38");
    expect(svg).toHaveAttribute("height", "24");

    const polygons = Array.from(svg!.querySelectorAll("polygon"));
    expect(polygons).toHaveLength(11);
    expect(polygons.map((polygon) => polygon.getAttribute("points"))).toEqual(
      EXPECTED_HELIOS_POLYGONS,
    );
  });

  it("acepta dimensiones personalizadas (34×21 para Footer) y className opcional", () => {
    const { container } = render(
      <PaneliosLogo width={34} height={21} className="sw-footer-brand-icon" />,
    );
    const svg = container.querySelector("svg");

    expect(svg).not.toBeNull();
    expect(svg).toHaveAttribute("width", "34");
    expect(svg).toHaveAttribute("height", "21");
    expect(svg).toHaveClass("sw-footer-brand-icon");
  });

  it("no introduce colores retirados en src/components/PaneliosLogo.tsx", () => {
    const componentPath = path.resolve(
      process.cwd(),
      "src/components/PaneliosLogo.tsx",
    );
    const source = fs.readFileSync(componentPath, "utf-8");
    expect(findRetiredPaletteMatches(source)).toEqual([]);
  });
});

describe("Activos estáticos del Hero y retiro de brand-icon.png (RF-2, RF-14, RNF-4)", () => {
  it("sirve las 6 fotografías WebP del Hero en public/assets/hero/slide-1..6.webp con cabecera RIFF....WEBP válida y tamaño exacto", () => {
    for (const { file, expectedBytes } of EXPECTED_HERO_SLIDE_BYTES) {
      const assetPath = path.resolve(process.cwd(), "public/assets/hero", file);
      expect(fs.existsSync(assetPath)).toBe(true);

      const buffer = fs.readFileSync(assetPath);
      expect(buffer.length).toBeGreaterThan(0);
      expect(buffer.length).toBe(expectedBytes);
      expect(buffer.subarray(0, 4).toString("ascii")).toBe("RIFF");
      expect(buffer.subarray(8, 12).toString("ascii")).toBe("WEBP");
      expect(buffer.readUInt32LE(4) + 8).toBe(buffer.length);
    }
  });

  it("elimina del repositorio el archivo obsoleto public/assets/plates/brand-icon.png", () => {
    const legacyBrandIconPath = path.resolve(
      process.cwd(),
      "public/assets/plates/brand-icon.png",
    );
    expect(fs.existsSync(legacyBrandIconPath)).toBe(false);
  });
});
