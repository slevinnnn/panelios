import fs from "node:fs";
import path from "node:path";
import React from "react";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import PostventaPage, {
  metadata as postventaMetadata,
} from "@/app/postventa/page";
import { PostventaPortalPanel } from "@/components/PostventaPortalPanel";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";
import type { PublicPostventaPortalRecord } from "@/lib/postventa-logic";

const routerPushMock = vi.fn();
const routerRefreshMock = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/postventa",
  useRouter: () => ({
    push: routerPushMock,
    refresh: routerRefreshMock,
  }),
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

const MOCK_PORTAL: PublicPostventaPortalRecord = {
  saleId: "PNL-84K29M",
  clientName: "Carolina Vega",
  comuna: "Ñuñoa",
  installedAt: "2026-02-15T12:00:00.000Z",
  sistema: "Híbrido",
  techo: "Teja chilena",
  utility: "Enel",
  panels: 10,
  panelWatts: 580,
  panelType: "Tier 1 Monocristalino 580W",
  kwp: 5.8,
  estKwhMonth: 730,
  inverterLabel: "Inversor Híbrido 8 kW",
  batteryCount: 2,
  batteryKwh: 12,
  maintenancePriceClp: 135_000,
  maintenanceTierLabel: "9–14 paneles",
  technicalVisitPriceClp: 15_000,
  health: {
    status: "al-dia",
    label: "Sistema al día",
    detail: "Tu instalación está dentro del período óptimo.",
  },
  lastMaintenance: {
    id: "MNT-001",
    type: "Mantención Preventiva Completa",
    completedAt: "2026-08-12T12:00:00.000Z",
  },
  activeRequests: [],
  completedHistory: [
    {
      id: "MNT-001",
      type: "Mantención Preventiva Completa",
      status: "Realizada",
      estimatedPriceClp: 135_000,
      preferredDate: null,
      createdAt: "2026-08-01T10:00:00.000Z",
      completedAt: "2026-08-12T12:00:00.000Z",
    },
  ],
};

describe("PostventaPage (/postventa) y PostventaPortalPanel (/postventa/mi-sistema)", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    routerPushMock.mockReset();
    routerRefreshMock.mockReset();
  });

  it("renderiza Hero split invertido, Qué incluye ENCIMA de Cuidado preventivo (sin precios, con 3 fotos subidas), visita técnica ($15.000) y FAQ", () => {
    expect(postventaMetadata.title).toContain("Postventa");
    const { container } = render(<PostventaPage />);

    expect(container.querySelector("header")).toBeInTheDocument();
    expect(container.querySelector("h1")).toBeInTheDocument();
    expect(container.querySelector("main")).toBeInTheDocument();
    expect(container.querySelector("footer")).toBeInTheDocument();

    // Orden exacto de secciones: Qué incluye está ENCIMA de Cuidado preventivo
    const sections = Array.from(
      container.querySelectorAll<HTMLElement>("[data-postventa-section]"),
    ).map((el) => el.getAttribute("data-postventa-section"));
    expect(sections).toEqual(["hero", "included", "support", "reasons", "faq"]);

    // Hero invertido: foto a la izquierda con el asset subido
    const heroImg = container.querySelector<HTMLImageElement>(".sw-pv-hero-img");
    expect(heroImg?.getAttribute("src")).toBe(
      "/assets/postventa/hero-postventa.jpg",
    );

    // Sección "Qué incluye": foto izquierda + 3 tarjetas desplegables derecha SIN precios
    const includedSection = container.querySelector<HTMLElement>(
      '[data-postventa-section="included"]',
    );
    expect(includedSection).toBeInTheDocument();
    expect(includedSection?.textContent ?? "").not.toMatch(/\$\s?\d/);
    expect(includedSection?.textContent).toContain("3 a 4 horas");

    const serviceTabs = includedSection!.querySelectorAll('[role="tab"]');
    expect(serviceTabs).toHaveLength(3);
    fireEvent.click(serviceTabs[1]);
    expect(
      includedSection!.querySelector(".sw-pv-split-media"),
    ).toHaveAttribute("data-active-service", "mediciones");

    const includedPhotos = Array.from(
      includedSection!.querySelectorAll<HTMLImageElement>("img"),
    ).map((img) => img.getAttribute("src"));
    expect(includedPhotos).toEqual([
      "/assets/postventa/mantencion-conexionado.jpg",
      "/assets/postventa/mantencion-mediciones.jpg",
      "/assets/postventa/mantencion-limpieza.jpg",
    ]);

    // Sección soporte y visita técnica SIN precios en la tarjeta
    const supportSection = container.querySelector<HTMLElement>(
      '[data-postventa-section="support"]',
    );
    expect(supportSection?.textContent ?? "").not.toMatch(/\$\s?\d/);
    expect(supportSection?.textContent).toContain("Contactar por WhatsApp");

    // Sección Cuidado Preventivo estilo ClearPath + GhostFibers (sin CTA final)
    const reasonsSection = container.querySelector<HTMLElement>(
      '[data-postventa-section="reasons"]',
    );
    expect(reasonsSection).toBeInTheDocument();
    expect(reasonsSection?.querySelector("h2")?.textContent).toMatch(
      /Cuidado\s+Preventivo/,
    );
    expect(
      reasonsSection?.querySelector(".ghost-fibers-canvas"),
    ).toBeInTheDocument();
    expect(
      reasonsSection?.querySelector('[data-testid="care-step-ticker"]'),
    ).toBeInTheDocument();
    const careTitles = Array.from(
      reasonsSection!.querySelectorAll<HTMLHeadingElement>(".sw-pv-care-step-title"),
    ).map((el) => el.textContent?.trim());
    expect(careTitles).toEqual([
      "Protege tu producción",
      "Cuida tu inversión",
      "Anticipa desvíos",
    ]);
  });

  it("inicia sesión con N° de venta + verificación y redirige a /postventa/mi-sistema", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 200,
      json: async () => ({ ok: true, redirectTo: "/postventa/mi-sistema" }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<PostventaPage />);

    fireEvent.change(screen.getByLabelText(/^Número de venta$/i), {
      target: { value: "PNL-84K29M" },
    });
    fireEvent.change(screen.getByLabelText(/Verificación rápida/i), {
      target: { value: "2222" },
    });

    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: /Entrar a mi sistema/i }),
      );
    });

    await waitFor(() => {
      expect(routerPushMock).toHaveBeenCalledWith("/postventa/mi-sistema");
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/postventa/session",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("permite abrir ¿No encuentras tu número de venta? y solicita reenvío con respuesta neutral", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValueOnce({
        ok: true,
        status: 200,
        json: async () => ({
          ok: true,
          message:
            "Si el correo coincide con una instalación activa, enviaremos tu número de venta en los próximos minutos.",
        }),
      }),
    );

    render(<PostventaPage />);

    fireEvent.click(
      screen.getByRole("button", {
        name: /¿No encuentras tu número de venta\?/i,
      }),
    );
    fireEvent.change(screen.getByLabelText(/Correo de tu cotización inicial/i), {
      target: { value: "cliente@ejemplo.cl" },
    });

    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: /Reenviar mi número de venta/i }),
      );
    });

    await waitFor(() => {
      expect(
        screen.getByTestId("postventa-recovery-feedback"),
      ).toHaveTextContent("Si el correo coincide");
    });
  });

  it("en /postventa/mi-sistema omite el subtítulo redundante del banner, muestra tabla unificada (fecha/tipo/costo), abre modal al pedir servicio y muestra las 2 secciones interactivas con foto izquierda", async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce({
      ok: true,
      status: 201,
      json: async () => ({
        ok: true,
        maintenance: { id: "MNT-VIS1", estimatedPriceClp: 15_000 },
        portal: {
          ...MOCK_PORTAL,
          activeRequests: [
            {
              id: "MNT-VIS1",
              type: "Visita de Revisión Técnica",
              status: "Solicitada",
              estimatedPriceClp: 15_000,
              preferredDate: "2026-12-30",
              createdAt: "2026-12-21T15:00:00.000Z",
              completedAt: null,
            },
          ],
        },
      }),
    });
    vi.stubGlobal("fetch", fetchMock);

    render(<PostventaPortalPanel initialPortal={MOCK_PORTAL} />);

    const portalEl = screen.getByTestId("postventa-client-portal");
    expect(portalEl.textContent).toContain("Carolina Vega");
    expect(portalEl.textContent).toContain("PNL-84K29M");
    expect(portalEl.textContent).not.toContain("Instalación finalizada el");
    expect(portalEl.textContent).toContain("15-02-2026");
    expect(portalEl.textContent).toContain("10 paneles");
    expect(portalEl.textContent).toContain("580 W");
    expect(portalEl.textContent).toContain("Inversor Híbrido 8 kW");
    expect(portalEl.textContent).toContain("2 baterías");
    expect(portalEl.textContent).toContain("12 kWh");
    expect(portalEl.textContent).toContain("730 kWh / mes");

    // Tabla unificada de mantenciones muestra fecha, tipo y costo
    const historyTable = screen.getByTestId("postventa-history-table");
    expect(historyTable.textContent).toContain("12-08-2026");
    expect(historyTable.textContent).toContain("Mantención Preventiva Completa");
    expect(historyTable.textContent).toContain("$135.000 CLP");

    // El modal está cerrado inicialmente
    expect(
      screen.queryByTestId("postventa-request-modal"),
    ).not.toBeInTheDocument();

    // Abrir modal con el botón "Solicitar un servicio"
    fireEvent.click(screen.getByTestId("postventa-open-request-modal"));
    expect(screen.getByTestId("postventa-request-modal")).toBeInTheDocument();

    // Antes de elegir servicio, NO muestra el recuadro de precio
    expect(
      screen.queryByTestId("postventa-service-price-box"),
    ).not.toBeInTheDocument();
    expect(
      screen.getByTestId("postventa-select-service-prompt"),
    ).toBeInTheDocument();

    // Al seleccionar Mantención Preventiva Completa -> muestra $135.000 CLP (10 paneles)
    fireEvent.click(
      screen.getByRole("button", { name: /Mantención Preventiva Completa/i }),
    );
    expect(screen.getByTestId("postventa-selected-price")).toHaveTextContent(
      "$135.000 CLP",
    );

    // Al cambiar a Visita de Revisión Técnica -> muestra $15.000 CLP + nota de traslado
    fireEvent.click(
      screen.getByRole("button", { name: /Visita de Revisión Técnica/i }),
    );
    expect(screen.getByTestId("postventa-selected-price")).toHaveTextContent(
      "$15.000 CLP",
    );
    expect(screen.getByTestId("postventa-service-price-box")).toHaveTextContent(
      /traslado/i,
    );

    // Enviar solicitud -> cierra modal y muestra aviso de éxito + nueva fila en la tabla
    await act(async () => {
      fireEvent.click(
        screen.getByRole("button", { name: /Confirmar solicitud de servicio/i }),
      );
    });

    await waitFor(() => {
      expect(screen.getByTestId("postventa-request-success")).toHaveTextContent(
        "MNT-VIS1",
      );
    });
    expect(screen.getByTestId("postventa-history-table").textContent).toContain(
      "$15.000 CLP",
    );

    // Dos secciones consecutivas con foto izquierda + 3 tarjetas desplegables derecha
    const mantShowcase = screen.getByTestId("portal-mantencion-showcase");
    const mantTabs = mantShowcase.querySelectorAll('[role="tab"]');
    expect(mantTabs).toHaveLength(3);
    fireEvent.click(mantTabs[2]);
    expect(mantShowcase.querySelector(".sw-pv-split-media")).toHaveAttribute(
      "data-active-service",
      "limpieza",
    );

    const visitaShowcase = screen.getByTestId("portal-visita-showcase");
    const visitaTabs = visitaShowcase.querySelectorAll('[role="tab"]');
    expect(visitaTabs).toHaveLength(3);
    fireEvent.click(visitaTabs[1]);
    expect(visitaShowcase.querySelector(".sw-pv-split-media")).toHaveAttribute(
      "data-active-service",
      "alertas",
    );

    // Ninguna de las 2 tarjetas explicativas del portal muestra precios
    const mantCard = portalEl.querySelector(
      '[data-portal-service-section="mantencion"]',
    );
    const visitaCard = portalEl.querySelector(
      '[data-portal-service-section="visita-tecnica"]',
    );
    expect(mantCard?.textContent ?? "").not.toMatch(/\$\s?\d/);
    expect(visitaCard?.textContent ?? "").not.toMatch(/\$\s?\d/);
  });

  it("respeta 100 % la paleta oficial Platino & Aqua Splash y 0 uppercase en postventa.css y postventa-preventive-care.css", () => {
    const css = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/postventa.css"),
      "utf-8",
    );
    const careCss = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/postventa-preventive-care.css"),
      "utf-8",
    );
    expect(findRetiredPaletteMatches(css)).toEqual([]);
    expect(css).not.toMatch(/text-transform:\s*uppercase/i);
    expect(findRetiredPaletteMatches(careCss)).toEqual([]);
    expect(careCss).not.toMatch(/text-transform:\s*uppercase/i);
  });
});
