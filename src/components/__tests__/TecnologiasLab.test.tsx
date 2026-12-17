import { readFileSync } from "node:fs";
import path from "node:path";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { TecnologiasLab } from "@/components/TecnologiasLab";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";
import {
  REVEAL_BLOCK_STAGGER_MS,
  REVEAL_H2_WORD_STAGGER_MS,
  SECTION_CASCADE_DELAYS_MS,
} from "@/lib/reveal-logic";
import {
  ANCHOR_HOTSPOTS,
  BATTERY_APPLIANCES,
  PANEL_APPLIANCES,
  TECH_CATALOG,
} from "@/lib/tecnologias-data";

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

let originalGetContext: typeof HTMLCanvasElement.prototype.getContext;

beforeEach(() => {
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

describe("TecnologiasLab (Spec 013 T4: RF-7 a RF-25, RNF-1, RNF-4 a RNF-6, CL-1 a CL-7)", () => {
  it("renderiza las 4 tarjetas del acordeón visual accesibles en orden fijo con sus imágenes, títulos y descripciones, y permite navegarlas por teclado (ArrowRight/ArrowLeft/Home/End)", () => {
    render(<TecnologiasLab />);

    const tablist = screen.getByRole("tablist", {
      name: /Tecnologías Panelios/i,
    });
    const tabs = within(tablist).getAllByRole("tab");
    expect(tabs).toHaveLength(4);
    expect(tabs.map((t) => t.getAttribute("aria-label"))).toEqual([
      "01 Paneles 585 W",
      "02 Inversor Huawei",
      "03 Batería Huawei LUNA2000",
      "04 Anclaje Panelios",
    ]);
    expect(
      tabs.map((t) =>
        t.querySelector(".sw-tech-accordion-title")?.textContent?.trim(),
      ),
    ).toEqual([
      "Paneles 585 W",
      "Inversor Huawei",
      "Batería Huawei LUNA2000",
      "Anclaje Panelios",
    ]);
    expect(
      tabs.map((t) =>
        t.querySelector(".sw-tech-accordion-img")?.getAttribute("src"),
      ),
    ).toEqual([
      TECH_CATALOG.paneles.imageSrc,
      TECH_CATALOG.inversor.imageSrc,
      TECH_CATALOG.bateria.imageSrc,
      TECH_CATALOG.anclaje.imageSrc,
    ]);
    expect(
      tabs.map((t) =>
        t.querySelector(".sw-tech-accordion-desc")?.textContent?.trim(),
      ),
    ).toEqual([
      TECH_CATALOG.paneles.hoverDescription,
      TECH_CATALOG.inversor.hoverDescription,
      TECH_CATALOG.bateria.hoverDescription,
      TECH_CATALOG.anclaje.hoverDescription,
    ]);

    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tabpanel")).toHaveAttribute(
      "aria-labelledby",
      tabs[0].id,
    );

    // ArrowRight -> tab 02
    tabs[0].focus();
    fireEvent.keyDown(tabs[0], { key: "ArrowRight" });
    expect(tabs[1]).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(tabs[1]);

    // End -> tab 04
    fireEvent.keyDown(tabs[1], { key: "End" });
    expect(tabs[3]).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(tabs[3]);

    // ArrowRight wrap -> tab 01
    fireEvent.keyDown(tabs[3], { key: "ArrowRight" });
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(tabs[0]);

    // ArrowLeft wrap -> tab 04
    fireEvent.keyDown(tabs[0], { key: "ArrowLeft" });
    expect(tabs[3]).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(tabs[3]);

    // Home -> tab 01
    fireEvent.keyDown(tabs[3], { key: "Home" });
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(document.activeElement).toBe(tabs[0]);
  });

  it("Pestaña 01: muestra UNA SOLA imagen de panel sobre el selector incluso en N=6 y N=12, valida límites 1..12, curva solar, lluvia invernal, sobrecarga + Agregar K y 0 W", () => {
    const { container } = render(<TecnologiasLab />);

    // Estado inicial: 2 paneles, Verano, 250 W activos, sin lluvia ni badge aqua sobre el preview
    const previewBox = screen.getByTestId("panels-single-preview");
    expect(within(previewBox).getAllByRole("img")).toHaveLength(1);
    expect(within(previewBox).getByRole("img")).toHaveAttribute(
      "src",
      TECH_CATALOG.paneles.imageSrc,
    );
    expect(previewBox.querySelector(".sw-tech-single-preview-badge")).toBeNull();

    // Presupuesto instantáneo vs. electrodomésticos va inmediatamente después de la fila de selección y antes de la curva solar
    const simStack = container.querySelector(".sw-tech-sim-stack");
    expect(simStack).not.toBeNull();
    const stackChildren = Array.from(simStack?.children ?? []);
    expect(stackChildren[0]).toHaveClass("sw-tech-controls-row");
    expect(stackChildren[1]).toHaveClass("sw-tech-budget-card");
    expect(stackChildren[2]).toHaveClass("sw-tech-curve-card");
    expect(container.querySelector("[data-winter-rain='true']")).toBeNull();
    expect(screen.getByTestId("panels-load-readout")).toHaveTextContent("250 W");
    expect(screen.getByTestId("panels-available-readout")).toHaveTextContent(
      "1.170 W",
    );

    // Curva solar SVG 07:00-19:00 presente
    const solarCurve = screen.getByTestId("solar-curve-svg");
    expect(solarCurve).toBeInTheDocument();
    expect(solarCurve).toHaveTextContent("07:00");
    expect(solarCurve).toHaveTextContent("13:00");
    expect(solarCurve).toHaveTextContent("19:00");

    // Subir a 6 paneles vía slider -> sigue habiendo UNA SOLA imagen en el preview
    const slider = screen.getByRole("slider", {
      name: /Cantidad de paneles solares/i,
    });
    fireEvent.change(slider, { target: { value: "6" } });
    expect(within(previewBox).getAllByRole("img")).toHaveLength(1);

    // Subir a 12 paneles -> botón + deshabilitado y sigue habiendo UNA SOLA imagen
    fireEvent.change(slider, { target: { value: "12" } });
    expect(within(previewBox).getAllByRole("img")).toHaveLength(1);
    const incBtn = screen.getByRole("button", {
      name: /Aumentar cantidad de paneles/i,
    });
    const decBtn = screen.getByRole("button", {
      name: /Reducir cantidad de paneles/i,
    });
    expect(incBtn).toBeDisabled();
    expect(decBtn).not.toBeDisabled();

    // Bajar a 1 panel -> botón − deshabilitado
    fireEvent.change(slider, { target: { value: "1" } });
    expect(decBtn).toBeDisabled();

    // Volver a 2 paneles y cambiar a Invierno -> monta lluvia invernal
    fireEvent.click(incBtn);
    const winterBtn = screen.getByRole("button", { name: /Invierno/i });
    fireEvent.click(winterBtn);
    expect(container.querySelector("[data-winter-rain='true']")).not.toBeNull();
    expect(screen.getByTestId("panels-available-readout")).toHaveTextContent(
      "538 W",
    );

    // Activar los 4 electrodomésticos restantes (total 8 = 2.640 W) -> sobrecarga con + Agregar 8 paneles recomendados
    for (const item of PANEL_APPLIANCES.slice(4)) {
      fireEvent.click(
        screen.getByRole("button", { name: new RegExp(item.label, "i") }),
      );
    }
    expect(screen.getByTestId("panels-load-readout")).toHaveTextContent(
      "2.640 W",
    );
    const alert = screen.getByRole("alert");
    expect(alert).toBeInTheDocument();

    const addRecommendedBtn = within(alert).getByRole("button", {
      name: /\+ Agregar 8 paneles recomendados/i,
    });
    fireEvent.click(addRecommendedBtn);

    // Ahora N = 10 -> 2.691 W disponibles -> sin sobrecarga
    expect(slider).toHaveValue("10");
    expect(screen.queryByRole("alert")).toBeNull();

    // Desactivar todos los artefactos -> 0 W sin sobrecarga ni NaN (CL-2)
    for (const item of PANEL_APPLIANCES) {
      fireEvent.click(
        screen.getByRole("button", { name: new RegExp(item.label, "i") }),
      );
    }
    expect(screen.getByTestId("panels-load-readout")).toHaveTextContent("0 W");
    expect(screen.queryByRole("alert")).toBeNull();
    expect(container.textContent).not.toContain("NaN");

    // Volver a Verano desmonta la lluvia inmediatamente (CL-3)
    fireEvent.click(screen.getByRole("button", { name: /Verano/i }));
    expect(container.querySelector("[data-winter-rain='true']")).toBeNull();
  });

  it("Pestaña 02: simula los 3 momentos, Reserva intocable 10%–80% y corte de luz < 10 ms reversible (RF-15 a RF-18, CL-4)", () => {
    render(<TecnologiasLab />);

    fireEvent.click(screen.getByRole("tab", { name: /02 Inversor Huawei/i }));

    // Estado inicial: Mediodía Solar, Reserva 30%, SoC 85%
    expect(screen.getByTestId("inverter-soc-readout")).toHaveTextContent("85 %");
    expect(screen.getByRole("status")).toHaveTextContent(/Mediodía Solar/i);

    // Cambiar a Madrugada (En Reserva) y subir reserva a 60 % -> SoC = 60 %
    fireEvent.click(
      screen.getByRole("button", { name: /Madrugada \(En Reserva\)/i }),
    );
    const reserveSlider = screen.getByRole("slider", {
      name: /Reserva intocable/i,
    });
    fireEvent.change(reserveSlider, { target: { value: "60" } });
    expect(screen.getByTestId("inverter-soc-readout")).toHaveTextContent("60 %");

    // Simular corte de luz en Madrugada con reserva 60 % -> < 10 ms, SoC = 54 %, Red desconectada (CL-4)
    const blackoutBtn = screen.getByRole("button", {
      name: /Simular corte de luz/i,
    });
    fireEvent.click(blackoutBtn);
    expect(blackoutBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("inverter-soc-readout")).toHaveTextContent("54 %");
    expect(screen.getByRole("status")).toHaveTextContent(/< 10 ms/i);
    expect(screen.getByRole("status")).toHaveTextContent(/desconectada/i);

    // Segundo clic revierte el corte
    fireEvent.click(blackoutBtn);
    expect(blackoutBtn).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("inverter-soc-readout")).toHaveTextContent("60 %");
  });

  it("Pestaña 03: muestra UNA SOLA imagen de batería Huawei LUNA2000 en 1 y 4 módulos, cronómetro H h MM m, 4 Modos, personalizado, 0 W y cero Pylontech", () => {
    const { container } = render(<TecnologiasLab />);

    fireEvent.click(
      screen.getByRole("tab", { name: /03 Batería Huawei LUNA2000/i }),
    );

    const previewBox = screen.getByTestId("battery-single-preview");
    expect(within(previewBox).getAllByRole("img")).toHaveLength(1);
    expect(within(previewBox).getByRole("img")).toHaveAttribute(
      "src",
      TECH_CATALOG.bateria.imageSrc,
    );
    expect(previewBox.querySelector(".sw-tech-single-preview-badge")).toBeNull();

    // Inicio: 1 módulo (4,5 kWh útiles), Solo Refrigerador (150 W) -> 30 h 00 m
    const decBtn = screen.getByRole("button", {
      name: /Reducir módulos de batería/i,
    });
    const incBtn = screen.getByRole("button", {
      name: /Aumentar módulos de batería/i,
    });
    expect(decBtn).toBeDisabled();
    expect(screen.getByTestId("battery-autonomy-readout")).toHaveTextContent(
      "30 h 00 m",
    );

    // Subir a 4 módulos -> sigue habiendo UNA SOLA imagen y + deshabilitado
    const slider = screen.getByRole("slider", {
      name: /Cantidad de módulos de batería/i,
    });
    fireEvent.change(slider, { target: { value: "4" } });
    expect(within(previewBox).getAllByRole("img")).toHaveLength(1);
    expect(incBtn).toBeDisabled();
    expect(screen.getByTestId("battery-autonomy-readout")).toHaveTextContent(
      "120 h 00 m",
    );

    // Seleccionar Modo Casa Activa (690 W)
    const activeHouseBtn = screen.getByRole("button", { name: /Casa Activa/i });
    fireEvent.click(activeHouseBtn);
    expect(activeHouseBtn).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("battery-load-readout")).toHaveTextContent("690 W");

    // Personalizar encendiendo Carga Celulares (+20 W -> 710 W): se desmarca el modo y aparece Personalizado (CL-5)
    const phonesBtn = screen.getByRole("button", {
      name: /Carga Celulares/i,
    });
    fireEvent.click(phonesBtn);
    expect(activeHouseBtn).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByTestId("battery-mode-badge")).toHaveTextContent(
      /Personalizado/i,
    );

    // Al volver a desactivar Carga Celulares vuelve a marcarse Casa Activa (CL-5)
    fireEvent.click(phonesBtn);
    expect(activeHouseBtn).toHaveAttribute("aria-pressed", "true");

    // Desactivar todos los artefactos -> En espera / Sin consumo (CL-2)
    const appliancesGroup = screen.getByRole("group", {
      name: /Artefactos de respaldo en batería/i,
    });
    for (const item of BATTERY_APPLIANCES) {
      const btn = within(appliancesGroup).getByRole("button", {
        name: new RegExp(item.label.replace("+", "\\+"), "i"),
      });
      if (btn.getAttribute("aria-pressed") === "true") {
        fireEvent.click(btn);
      }
    }
    expect(screen.getByTestId("battery-autonomy-readout")).toHaveTextContent(
      "En espera",
    );
    expect(screen.getByTestId("battery-substatus")).toHaveTextContent(
      "Sin consumo",
    );
    expect(container.textContent).not.toContain("NaN");
    expect(container.textContent).not.toContain("Infinity");
    expect(container.textContent?.toLowerCase()).not.toContain("pylontech");
  });

  it("Pestaña 04: opera 3 hotspots clicables, slider 0–100 %, 4 presets e indicadores constantes 0,0 mm / 100 % Hermético / > 2,8x", () => {
    render(<TecnologiasLab />);

    fireEvent.click(screen.getByRole("tab", { name: /04 Anclaje Panelios/i }));

    // Hotspot 1 activo al iniciar y Reposo 0 %
    const hotspotCard = screen.getByTestId("anchor-hotspot-card");
    expect(hotspotCard).toHaveTextContent(ANCHOR_HOTSPOTS[0].title);
    expect(screen.getByTestId("anchor-status-badge")).toHaveTextContent("Reposo");

    // Cambiar a hotspot 2 y 3
    fireEvent.click(
      screen.getByRole("button", {
        name: /2.*Pernería de acero inoxidable A2\/304/i,
      }),
    );
    expect(hotspotCard).toHaveTextContent(ANCHOR_HOTSPOTS[1].title);

    fireEvent.click(
      screen.getByRole("button", {
        name: /3.*Sello EPDM bicapa impermeable/i,
      }),
    );
    expect(hotspotCard).toHaveTextContent(ANCHOR_HOTSPOTS[2].title);

    // Probar presets y slider -> los 3 indicadores constantes nunca cambian
    fireEvent.click(screen.getByRole("button", { name: /Sismo 9\.0\+/i }));
    expect(screen.getByTestId("anchor-status-badge")).toHaveTextContent(
      "Sismo 9.0+",
    );
    const stressSlider = screen.getByRole("slider", {
      name: /Nivel de exigencia estructural/i,
    });
    expect(stressSlider).toHaveValue("100");

    const integrityStrip = screen.getByTestId("anchor-integrity-strip");
    expect(integrityStrip).toHaveTextContent("0,0 mm");
    expect(integrityStrip).toHaveTextContent("100 % Hermético");
    expect(integrityStrip).toHaveTextContent("> 2,8x");
  });

  it("conserva el estado de cada pestaña durante la visita y desmonta la lluvia al salir de Paneles (RF-8, CL-3, CL-7)", () => {
    const { container } = render(<TecnologiasLab />);

    // Configurar Paneles: 5 paneles + Invierno (lluvia montada)
    fireEvent.change(
      screen.getByRole("slider", { name: /Cantidad de paneles solares/i }),
      { target: { value: "5" } },
    );
    fireEvent.click(screen.getByRole("button", { name: /Invierno/i }));
    expect(container.querySelector("[data-winter-rain='true']")).not.toBeNull();

    // Cambiar a Batería -> lluvia se desmonta de inmediato
    fireEvent.click(
      screen.getByRole("tab", { name: /03 Batería Huawei LUNA2000/i }),
    );
    expect(container.querySelector("[data-winter-rain='true']")).toBeNull();

    // Configurar 3 módulos en Batería
    fireEvent.change(
      screen.getByRole("slider", { name: /Cantidad de módulos de batería/i }),
      { target: { value: "3" } },
    );

    // Volver a Paneles -> conserva 5 paneles + Invierno y reanuda lluvia
    fireEvent.click(screen.getByRole("tab", { name: /01 Paneles 585 W/i }));
    expect(
      screen.getByRole("slider", { name: /Cantidad de paneles solares/i }),
    ).toHaveValue("5");
    expect(container.querySelector("[data-winter-rain='true']")).not.toBeNull();

    // Volver a Batería -> conserva 3 módulos
    fireEvent.click(
      screen.getByRole("tab", { name: /03 Batería Huawei LUNA2000/i }),
    );
    expect(
      screen.getByRole("slider", { name: /Cantidad de módulos de batería/i }),
    ).toHaveValue("3");
  });

  it("abre el Cajón lateral accesible con trampa de foco, bloqueo de scroll, cierre por Escape/backdrop/botón y retorno de foco (RF-24, RF-25)", () => {
    render(<TecnologiasLab />);

    const triggerBtn = screen.getByRole("button", {
      name: /Ver especificaciones técnicas/i,
    });
    triggerBtn.focus();
    fireEvent.click(triggerBtn);

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveAttribute("aria-labelledby");
    expect(document.body.style.overflow).toBe("hidden");
    expect(dialog).toHaveTextContent(TECH_CATALOG.paneles.modelName);

    const closeBtn = within(dialog).getByRole("button", {
      name: /Cerrar especificaciones técnicas/i,
    });
    expect(document.activeElement).toBe(closeBtn);

    // Trampa de foco: Shift+Tab desde el primer elemento enfocable vuelve al último dentro del dialog
    fireEvent.keyDown(dialog, { key: "Tab", shiftKey: true });
    expect(dialog.contains(document.activeElement)).toBe(true);

    // Cierre por Escape devuelve foco al disparador y restaura overflow
    fireEvent.keyDown(document, { key: "Escape" });
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.body.style.overflow).toBe("");
    expect(document.activeElement).toBe(triggerBtn);

    // Reabrir y cerrar por clic en backdrop
    fireEvent.click(triggerBtn);
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByTestId("tech-drawer-backdrop"));
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(triggerBtn);

    // Reabrir y cerrar con botón ×
    fireEvent.click(triggerBtn);
    fireEvent.click(
      screen.getByRole("button", { name: /Cerrar especificaciones técnicas/i }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(document.activeElement).toBe(triggerBtn);
  });

  it("muestra respaldo visual limpio si falla la carga de imágenes del producto o selector (RNF-6)", () => {
    render(<TecnologiasLab />);

    const rightCardImg = screen.getByTestId("tech-product-card-img");
    fireEvent.error(rightCardImg);
    expect(screen.getByTestId("tech-product-card-media")).toHaveAttribute(
      "data-image-fallback",
      "true",
    );

    const previewImg = within(
      screen.getByTestId("panels-single-preview"),
    ).getByRole("img");
    fireEvent.error(previewImg);
    expect(screen.getByTestId("panels-single-preview")).toHaveAttribute(
      "data-image-fallback",
      "true",
    );
  });

  it("cumple 0 colores retirados, 0 cianes externos y 0 menciones a Pylontech en TecnologiasLab.tsx", () => {
    const src = readFileSync(
      path.resolve(__dirname, "../TecnologiasLab.tsx"),
      "utf8",
    );
    expect(findRetiredPaletteMatches(src)).toEqual([]);
    expect(src.toLowerCase()).not.toContain("#00c2cb");
    expect(src.toLowerCase()).not.toContain("#0891b2");
    expect(src.toLowerCase()).not.toContain("pylontech");
  });

  it("aplica revelaciones descendentes de scroll calibradas (H2 0ms nivel h2 -> bajada text 300ms -> tablist/sim-col/aside card 480/620/760ms) sin envolver el contenido condicional de pestañas (Spec 015 T4: RF-5, RF-6, RF-7, CL-3, CL-5)", () => {
    const { container } = render(<TecnologiasLab />);

    // H2 con RevealText nivel h2, baseDelayMs = 0ms (headingSolo), stagger 65ms
    const heading = container.querySelector<HTMLElement>("h2.sw-tech-lab-heading");
    expect(heading).not.toBeNull();
    expect(heading).toHaveClass("sw-reveal-text");
    expect(heading).toHaveAttribute("data-reveal-level", "h2");
    expect(heading).not.toHaveAttribute("data-reveal-immediate");
    expect(heading).toHaveTextContent(
      "Simulador interactivo del ecosistema solar",
    );

    const firstWord = heading?.querySelector<HTMLElement>(
      '.sw-reveal-word[data-reveal-word-index="0"]',
    );
    const secondWord = heading?.querySelector<HTMLElement>(
      '.sw-reveal-word[data-reveal-word-index="1"]',
    );
    expect(firstWord?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${SECTION_CASCADE_DELAYS_MS.headingSolo}ms`,
    );
    expect(secondWord?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${SECTION_CASCADE_DELAYS_MS.headingSolo + REVEAL_H2_WORD_STAGGER_MS}ms`,
    );

    // Bajada introductoria con ScrollReveal variant="text" en 300ms
    const lead = container.querySelector<HTMLElement>("p.sw-tech-lab-lead");
    expect(lead).not.toBeNull();
    expect(lead).toHaveClass("sw-scroll-reveal");
    expect(lead).toHaveAttribute("data-reveal-variant", "text");
    expect(lead).not.toHaveAttribute("data-reveal-immediate");
    expect(lead?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${SECTION_CASCADE_DELAYS_MS.body}ms`,
    );

    // Barra de pestañas envuelta en ScrollReveal variant="card" (480ms, staggerIndex 0)
    const tablist = screen.getByRole("tablist", {
      name: /Tecnologías Panelios/i,
    });
    const tablistReveal = tablist.closest<HTMLElement>(".sw-scroll-reveal");
    expect(tablistReveal).not.toBeNull();
    expect(tablistReveal).toHaveAttribute("data-reveal-variant", "card");
    expect(tablistReveal?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${SECTION_CASCADE_DELAYS_MS.media}ms`,
    );

    // Columna simulador con ScrollReveal variant="card" (480 + 140 = 620ms, staggerIndex 1)
    const simCol = container.querySelector<HTMLElement>(".sw-tech-sim-col");
    expect(simCol).not.toBeNull();
    expect(simCol).toHaveClass("sw-scroll-reveal");
    expect(simCol).toHaveAttribute("data-reveal-variant", "card");
    expect(simCol?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${SECTION_CASCADE_DELAYS_MS.media + REVEAL_BLOCK_STAGGER_MS}ms`,
    );

    // Columna ficha técnica como <aside> con ScrollReveal as="aside" variant="card" (480 + 280 = 760ms, staggerIndex 2)
    const productCol = container.querySelector<HTMLElement>(
      "aside.sw-tech-product-col",
    );
    expect(productCol).not.toBeNull();
    expect(productCol?.tagName.toLowerCase()).toBe("aside");
    expect(productCol).toHaveClass("sw-scroll-reveal");
    expect(productCol).toHaveAttribute("data-reveal-variant", "card");
    expect(productCol?.style.getPropertyValue("--sw-reveal-delay")).toBe(
      `${SECTION_CASCADE_DELAYS_MS.media + 2 * REVEAL_BLOCK_STAGGER_MS}ms`,
    );

    // El contenido condicional interno (.sw-tech-sim-stack) NO contiene wrappers ScrollReveal
    const simStack = simCol?.querySelector<HTMLElement>(".sw-tech-sim-stack");
    expect(simStack).not.toBeNull();
    expect(simStack?.querySelectorAll(".sw-scroll-reveal")).toHaveLength(0);

    // Orden numérico exacto: 0 < 300 < 480 < 620 < 760
    expect(SECTION_CASCADE_DELAYS_MS.headingSolo).toBe(0);
    expect(SECTION_CASCADE_DELAYS_MS.body).toBe(300);
    expect(SECTION_CASCADE_DELAYS_MS.media).toBe(480);
    expect(SECTION_CASCADE_DELAYS_MS.media + REVEAL_BLOCK_STAGGER_MS).toBe(620);
    expect(SECTION_CASCADE_DELAYS_MS.media + 2 * REVEAL_BLOCK_STAGGER_MS).toBe(
      760,
    );
  });

  it("ejecuta la revelación del laboratorio una única vez sin re-ocultar ni re-animar al alternar las 4 pestañas ni interferir con Canvas 2.5D, lluvia ni Drawer (Spec 015 T4: RF-7)", () => {
    const originalIO = globalThis.IntersectionObserver;
    const observers: Array<{
      callback: IntersectionObserverCallback;
      elements: Set<Element>;
    }> = [];

    class MockIntersectionObserver implements IntersectionObserver {
      readonly root = null;
      readonly rootMargin: string;
      readonly thresholds: ReadonlyArray<number>;
      private readonly record: {
        callback: IntersectionObserverCallback;
        elements: Set<Element>;
      };

      constructor(
        callback: IntersectionObserverCallback,
        options?: IntersectionObserverInit,
      ) {
        this.rootMargin = options?.rootMargin ?? "0px";
        this.thresholds = Array.isArray(options?.threshold)
          ? options.threshold
          : [options?.threshold ?? 0];
        this.record = { callback, elements: new Set() };
        observers.push(this.record);
      }

      observe(target: Element) {
        this.record.elements.add(target);
      }

      unobserve(target: Element) {
        this.record.elements.delete(target);
      }

      disconnect() {
        this.record.elements.clear();
      }

      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    }

    globalThis.IntersectionObserver =
      MockIntersectionObserver as unknown as typeof IntersectionObserver;

    const rectSpy = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue({
        top: 1200,
        bottom: 1600,
        left: 0,
        right: 1200,
        width: 1200,
        height: 400,
        x: 0,
        y: 1200,
        toJSON: () => ({}),
      } as DOMRect);

    try {
      const { container } = render(<TecnologiasLab />);

      const heading = container.querySelector<HTMLElement>(
        "h2.sw-tech-lab-heading",
      )!;
      const lead = container.querySelector<HTMLElement>("p.sw-tech-lab-lead")!;
      const tablistReveal = screen
        .getByRole("tablist", { name: /Tecnologías Panelios/i })
        .closest<HTMLElement>(".sw-scroll-reveal")!;
      const simCol =
        container.querySelector<HTMLElement>(".sw-tech-sim-col")!;
      const productCol = container.querySelector<HTMLElement>(
        "aside.sw-tech-product-col",
      )!;

      const revealNodes = [heading, lead, tablistReveal, simCol, productCol];

      // Bajo el pliegue inician ocultos en espera de scroll
      for (const node of revealNodes) {
        expect(node).toHaveAttribute("data-reveal-state", "hidden");
      }

      const revealObserversAfterInit = observers.filter((obs) =>
        revealNodes.some((node) => obs.elements.has(node)),
      );
      expect(revealObserversAfterInit).toHaveLength(5);

      // Al intersectar en scroll, todos pasan a visible
      act(() => {
        for (const obs of observers) {
          const entries = Array.from(obs.elements).map(
            (target) =>
              ({
                target,
                isIntersecting: true,
                intersectionRatio: 0.25,
                boundingClientRect: { top: 200, bottom: 600 },
              }) as unknown as IntersectionObserverEntry,
          );
          if (entries.length > 0) {
            obs.callback(entries, {} as IntersectionObserver);
          }
        }
      });

      for (const node of revealNodes) {
        expect(node).toHaveAttribute("data-reveal-state", "visible");
      }

      const observersCreatedBeforeSwitch = observers.length;

      // Alternar las 4 pestañas nunca re-observa ni revierte a hidden ninguno de los 5 nodos de revelación
      fireEvent.click(screen.getByRole("tab", { name: /02 Inversor Huawei/i }));
      expect(container.querySelector("canvas")).not.toBeNull();
      for (const node of revealNodes) {
        expect(node).toHaveAttribute("data-reveal-state", "visible");
      }

      fireEvent.click(
        screen.getByRole("tab", { name: /03 Batería Huawei LUNA2000/i }),
      );
      expect(container.querySelector("canvas")).toBeNull();
      for (const node of revealNodes) {
        expect(node).toHaveAttribute("data-reveal-state", "visible");
      }

      fireEvent.click(
        screen.getByRole("tab", { name: /04 Anclaje Panelios/i }),
      );
      expect(container.querySelector("canvas")).not.toBeNull();
      for (const node of revealNodes) {
        expect(node).toHaveAttribute("data-reveal-state", "visible");
      }

      fireEvent.click(screen.getByRole("tab", { name: /01 Paneles 585 W/i }));
      expect(container.querySelector("canvas")).toBeNull();
      for (const node of revealNodes) {
        expect(node).toHaveAttribute("data-reveal-state", "visible");
      }

      // Ningún observer creado tras el relevo (p. ej. los de Canvas 2.5D) volvió a observar nodos de revelación
      const newRevealObservers = observers
        .slice(observersCreatedBeforeSwitch)
        .filter((obs) => revealNodes.some((node) => obs.elements.has(node)));
      expect(newRevealObservers).toHaveLength(0);
    } finally {
      rectSpy.mockRestore();
      globalThis.IntersectionObserver = originalIO;
    }
  });
});
