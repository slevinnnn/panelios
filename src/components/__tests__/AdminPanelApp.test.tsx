import fs from "node:fs";
import path from "node:path";
import React from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminPanelApp } from "@/components/AdminPanelApp";
import { createDefaultPlatformConfig } from "@/lib/admin-config-logic";
import {
  getCurrentChileYear,
  normalizeQuotesList,
} from "@/lib/admin-quotes-logic";
import type {
  AuditEntry,
  NormalizedQuote,
  PublicAdminAccount,
} from "@/lib/admin-types";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";

const mockPush = vi.fn();
const mockRefresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    refresh: mockRefresh,
  }),
}));

const SUPER_ADMIN_USER: PublicAdminAccount = {
  id: "acc-owner",
  name: "Super Admin Panelios",
  email: "superadmin@panelios.cl",
  role: "Super Admin",
  status: "Activo",
  isOwner: true,
  createdAt: "2026-11-01T10:00:00.000Z",
  lastLoginAt: "2026-12-08T10:00:00.000Z",
};

const COMMERCIAL_ADMIN_USER: PublicAdminAccount = {
  id: "acc-admin-1",
  name: "Camila Rojas",
  email: "camila@panelios.cl",
  role: "Admin",
  status: "Activo",
  isOwner: false,
  createdAt: "2026-11-10T10:00:00.000Z",
  lastLoginAt: "2026-12-08T09:00:00.000Z",
};

const SAMPLE_ACCOUNTS: PublicAdminAccount[] = [
  SUPER_ADMIN_USER,
  COMMERCIAL_ADMIN_USER,
];

const SAMPLE_AUDIT: AuditEntry[] = [
  {
    id: "aud-1",
    timestamp: "2026-12-08T10:00:00.000Z",
    actorId: SUPER_ADMIN_USER.id,
    actorName: SUPER_ADMIN_USER.name,
    actorRole: SUPER_ADMIN_USER.role,
    action: "Inició sesión en el panel",
  },
];

function buildSampleQuotes(): NormalizedQuote[] {
  return normalizeQuotesList([
    {
      id: "PNL-1001",
      createdAt: "2026-12-07T15:00:00.000Z",
      status: "Nuevo",
      ubicacion: {
        comuna: "Las Condes",
        address: "Av. Apoquindo 4500",
        lat: -33.4117,
        lng: -70.5669,
        utility: "Enel",
      },
      sistema: "On-Grid",
      techo: "teja-chilena",
      estetica: 8,
      calculo: {
        panels: 10,
        panelWatts: 445,
        panelType: "Full Black 445W",
        kwp: 4.45,
        totalCostClp: 4000000,
        monthlyBenefitClp: 90000,
      },
      contacto: {
        nombre: "Martín Silva",
        telefono: "+56911112222",
        email: "martin@example.com",
      },
    },
    {
      id: "PNL-1002",
      createdAt: "2026-12-06T12:00:00.000Z",
      status: "Visita técnica",
      ubicacion: {
        comuna: "Vitacura",
        address: "Av. Vitacura 3200",
        lat: -33.395,
        lng: -70.576,
        utility: "Enel",
      },
      sistema: "Híbrido",
      techo: "teja-asfaltica",
      estetica: 4,
      calculo: {
        panels: 8,
        panelWatts: 580,
        panelType: "Tier 1 Monocristalino 580W",
        kwp: 4.64,
        totalCostClp: 6000000,
        monthlyBenefitClp: 110000,
        batteryCount: 1,
      },
      contacto: {
        nombre: "Sofía Pérez",
        telefono: "+56933334444",
        email: "sofia@example.com",
      },
    },
    {
      id: "PNL-1003",
      createdAt: "2026-12-05T10:00:00.000Z",
      status: "Cerrado",
      ubicacion: {
        comuna: "El Bosque",
        address: "Río Toltén 5058",
        lat: -33.562,
        lng: -70.675,
        utility: "CGE",
      },
      sistema: "Off-Grid",
      techo: "losa-cemento",
      estetica: 5,
      calculo: {
        panels: 12,
        panelWatts: 580,
        panelType: "Tier 1 Monocristalino 580W",
        kwp: 6.96,
        totalCostClp: 8000000,
        monthlyBenefitClp: 130000,
        batteryCount: 2,
      },
      contacto: {
        nombre: "Daniel Ayala",
        telefono: "+56942962046",
        email: "daniel@example.com",
      },
    },
    {
      // Registro descartado: NO debe entrar en Pipeline estimado ni Ticket promedio
      id: "PNL-1004",
      createdAt: "2026-12-04T09:00:00.000Z",
      status: "Descartado",
      ubicacion: {
        comuna: "Las Condes",
        address: "Calle Los Militares 1200",
        lat: -33.409,
        lng: -70.571,
        utility: "Enel",
      },
      sistema: "On-Grid",
      techo: "zinc-metalico",
      estetica: 9,
      calculo: {
        panels: 6,
        panelWatts: 445,
        panelType: "Full Black 445W",
        kwp: 2.67,
        totalCostClp: 99000000,
        monthlyBenefitClp: 75000,
      },
      contacto: {
        nombre: "Cliente Descartado",
        telefono: "+56955556666",
        email: "descartado@example.com",
      },
    },
    {
      // Registro heredado sin cálculo, techo genérico y sin distribuidora ni estética
      id: "SW-LEGACY-1",
      createdAt: "2026-11-27T05:10:16.562Z",
      status: "Aún sin contactar",
      nombre: "Registro Histórico",
      telefono: "+56912345678",
      email: "historico@example.com",
      comuna: "Providencia",
      tipoTecho: "teja",
      tipoSistema: "hibrido",
    },
  ]);
}

describe("AdminPanelApp — Shell y Vista 1 Resumen y estadísticas (Spec 009 T7)", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("renderiza sidebar carbono con PaneliosLogo 3B (#ffffff), sin selector demo de rol ni '+ Simular cotización' (RF-13, RF-14, RNF-1)", () => {
    const quotes = buildSampleQuotes();
    const { container } = render(
      <AdminPanelApp
        user={SUPER_ADMIN_USER}
        initialQuotes={quotes}
        initialConfig={createDefaultPlatformConfig()}
        initialAccounts={SAMPLE_ACCOUNTS}
        initialAudit={SAMPLE_AUDIT}
      />,
    );

    const root = container.querySelector('[data-admin-authenticated="true"]');
    expect(root).not.toBeNull();
    expect(root).toHaveAttribute("data-admin-role", "Super Admin");
    expect(container.querySelector("footer")).toBeNull();

    const sidebar = container.querySelector("aside");
    expect(sidebar).not.toBeNull();
    expect(sidebar).toHaveAttribute("data-admin-sidebar", "carbon");

    const logoSvg = sidebar?.querySelector('svg[viewBox="0 0 120 74"]');
    expect(logoSvg).not.toBeNull();
    expect(logoSvg).toHaveAttribute("width", "34");
    expect(logoSvg).toHaveAttribute("height", "21");
    expect(logoSvg?.querySelectorAll("polygon")).toHaveLength(11);
    expect(sidebar?.textContent).toContain("PANELIOS");

    // Ausencia absoluta de selector demo de rol, Solo Lectura y + Simular cotización
    expect(sidebar?.querySelector("select")).toBeNull();
    expect(screen.queryByRole("combobox", { name: /rol/i })).toBeNull();
    expect(container.textContent).not.toMatch(/Simular cotizaci[oó]n/i);
    expect(container.textContent).not.toMatch(/Solo Lectura/i);
    expect(container.textContent).not.toMatch(/Cambiar rol/i);
    expect(container.textContent).not.toMatch(/Solar\s*Wave/i);

    // Un único H1 por vista
    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0]).toHaveTextContent("Resumen y estadísticas");
  });

  it("muestra exactamente 2 secciones de navegación para Admin y oculta las 3 exclusivas de Super Admin (RF-13)", () => {
    const quotes = buildSampleQuotes();
    const { container } = render(
      <AdminPanelApp
        user={COMMERCIAL_ADMIN_USER}
        initialQuotes={quotes}
        initialConfig={createDefaultPlatformConfig()}
      />,
    );

    const nav = screen.getByRole("navigation", {
      name: /Navegaci[oó]n del panel/i,
    });
    const navButtons = within(nav).getAllByRole("button");
    expect(navButtons).toHaveLength(4);

    expect(
      within(nav).getByRole("button", { name: /Resumen y estad[ií]sticas/i }),
    ).toHaveAttribute("aria-current", "page");
    const expectedNewCount = quotes.filter((q) => q.status === "Nuevo").length;
    expect(
      within(nav).getByRole("button", { name: /Base de cotizaciones/i }),
    ).toHaveTextContent(String(expectedNewCount));
    expect(
      within(nav).getByRole("button", { name: /Instalaciones/i }),
    ).toBeInTheDocument();
    expect(
      within(nav).getByRole("button", { name: /Mantenciones/i }),
    ).toBeInTheDocument();
    expect(
      container.querySelector("[data-realtime-state]"),
    ).not.toBeNull();

    expect(
      within(nav).queryByRole("button", { name: /Administradores y roles/i }),
    ).toBeNull();
    expect(
      within(nav).queryByRole("button", { name: /Precios y tarifas/i }),
    ).toBeNull();
    expect(
      within(nav).queryByRole("button", { name: /Auditor[ií]a y plataforma/i }),
    ).toBeNull();

    // Ficha de usuario en pie de sidebar
    const sidebar = container.querySelector("aside")!;
    expect(sidebar.textContent).toContain("CR");
    expect(sidebar.textContent).toContain("Camila Rojas");
    expect(sidebar.textContent).toContain("Admin");
  });

  it("muestra las 5 secciones para Super Admin y muestra 'Exportar CSV' únicamente en vistas comerciales (RF-13, RF-14)", async () => {
    const user = userEvent.setup();
    const quotes = buildSampleQuotes();

    render(
      <AdminPanelApp
        user={SUPER_ADMIN_USER}
        initialQuotes={quotes}
        initialConfig={createDefaultPlatformConfig()}
        initialAccounts={SAMPLE_ACCOUNTS}
        initialAudit={SAMPLE_AUDIT}
      />,
    );

    const nav = screen.getByRole("navigation", {
      name: /Navegaci[oó]n del panel/i,
    });
    expect(within(nav).getAllByRole("button")).toHaveLength(7);
    expect(
      within(nav).getByRole("button", { name: /Administradores y roles/i }),
    ).toHaveTextContent(String(SAMPLE_ACCOUNTS.length));

    // En Resumen y estadísticas → Exportar CSV visible
    expect(
      screen.getByRole("button", { name: /Exportar CSV/i }),
    ).toBeInTheDocument();

    // En Base de cotizaciones → Exportar CSV visible
    await user.click(
      within(nav).getByRole("button", { name: /Base de cotizaciones/i }),
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "Base de cotizaciones" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Exportar CSV/i }),
    ).toBeInTheDocument();

    // En Administradores y roles → Exportar CSV oculto
    await user.click(
      within(nav).getByRole("button", { name: /Administradores y roles/i }),
    );
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Administradores y roles",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Exportar CSV/i }),
    ).toBeNull();

    // En Precios y tarifas → Exportar CSV oculto
    await user.click(
      within(nav).getByRole("button", { name: /Precios y tarifas/i }),
    );
    expect(
      screen.getByRole("heading", { level: 1, name: "Precios y tarifas" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Exportar CSV/i }),
    ).toBeNull();

    // En Auditoría y plataforma → Exportar CSV oculto
    await user.click(
      within(nav).getByRole("button", { name: /Auditor[ií]a y plataforma/i }),
    );
    expect(
      screen.getByRole("heading", {
        level: 1,
        name: "Auditoría y plataforma",
      }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Exportar CSV/i }),
    ).toBeNull();
  });

  it("ejecuta el cierre de sesión llamando POST /api/admin/auth/logout, deshabilitando el botón y redirigiendo a /ingresar (RF-12)", async () => {
    const user = userEvent.setup();

    let resolveLogout!: (res: Response) => void;
    const pendingLogout = new Promise<Response>((resolve) => {
      resolveLogout = resolve;
    });
    vi.mocked(globalThis.fetch).mockReturnValueOnce(pendingLogout);

    render(
      <AdminPanelApp
        user={COMMERCIAL_ADMIN_USER}
        initialQuotes={[]}
        initialConfig={createDefaultPlatformConfig()}
      />,
    );

    const logoutBtn = screen.getByRole("button", { name: /Cerrar sesi[oó]n/i });
    await user.click(logoutBtn);

    await waitFor(() => {
      expect(logoutBtn).toBeDisabled();
      expect(logoutBtn).toHaveAttribute("aria-busy", "true");
    });

    resolveLogout(
      new Response(JSON.stringify({ ok: true }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/ingresar");
      expect(mockRefresh).toHaveBeenCalledTimes(1);
    });

    expect(globalThis.fetch).toHaveBeenCalledWith("/api/admin/auth/logout", {
      method: "POST",
    });
  });

  it("muestra alerta accesible y rehabilita 'Cerrar sesión' si falla la conexión al cerrar sesión", async () => {
    const user = userEvent.setup();
    vi.mocked(globalThis.fetch).mockRejectedValueOnce(new Error("Network"));

    render(
      <AdminPanelApp
        user={COMMERCIAL_ADMIN_USER}
        initialQuotes={[]}
        initialConfig={createDefaultPlatformConfig()}
      />,
    );

    const logoutBtn = screen.getByRole("button", { name: /Cerrar sesi[oó]n/i });
    await user.click(logoutBtn);

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/cerrar sesi[oó]n|servidor/i);
    expect(logoutBtn).not.toBeDisabled();
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("invoca GET /api/admin/cotizaciones/export al exportar CSV con registros disponibles y redirige a /ingresar si la sesión expiró (401)", async () => {
    const user = userEvent.setup();
    vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: false, error: "No autorizado" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    );

    render(
      <AdminPanelApp
        user={COMMERCIAL_ADMIN_USER}
        initialQuotes={buildSampleQuotes()}
        initialConfig={createDefaultPlatformConfig()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /Exportar CSV/i }));

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith(
        "/api/admin/cotizaciones/export",
        { method: "GET" },
      );
      expect(mockPush).toHaveBeenCalledWith("/ingresar");
      expect(mockRefresh).toHaveBeenCalledTimes(1);
    });
  });

  it("permite abrir y cerrar el menú deslizable móvil (<= 900 px) con botón hamburguesa, tecla Escape y selección de vista (RNF-3, RNF-4)", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <AdminPanelApp
        user={COMMERCIAL_ADMIN_USER}
        initialQuotes={buildSampleQuotes()}
        initialConfig={createDefaultPlatformConfig()}
      />,
    );

    const menuToggle = screen.getByRole("button", {
      name: /Abrir men[uú] de navegaci[oó]n/i,
    });
    const sidebar = container.querySelector("aside")!;

    expect(menuToggle).toHaveAttribute("aria-expanded", "false");
    expect(sidebar).not.toHaveClass("is-open");

    await user.click(menuToggle);
    expect(menuToggle).toHaveAttribute("aria-expanded", "true");
    expect(sidebar).toHaveClass("is-open");

    // Cierre por Escape
    await user.keyboard("{Escape}");
    expect(menuToggle).toHaveAttribute("aria-expanded", "false");
    expect(sidebar).not.toHaveClass("is-open");

    // Reabrir y cerrar al elegir una vista
    await user.click(menuToggle);
    expect(sidebar).toHaveClass("is-open");

    const nav = screen.getByRole("navigation", {
      name: /Navegaci[oó]n del panel/i,
    });
    await user.click(
      within(nav).getByRole("button", { name: /Base de cotizaciones/i }),
    );
    expect(sidebar).not.toHaveClass("is-open");
  });

  it("calcula y renderiza los 4 KPIs tabulares y los 4 gráficos en paleta Platino & Aqua Volt con datos reales y heredados (RF-15, RF-16, CL-4)", () => {
    const quotes = buildSampleQuotes();
    const { container } = render(
      <AdminPanelApp
        user={SUPER_ADMIN_USER}
        initialQuotes={quotes}
        initialConfig={createDefaultPlatformConfig()}
        initialAccounts={SAMPLE_ACCOUNTS}
        initialAudit={SAMPLE_AUDIT}
      />,
    );

    // 4 tarjetas KPI con cifras tabulares
    const kpiCards = container.querySelectorAll(".pnl-kpi-card");
    expect(kpiCards).toHaveLength(4);

    // KPI 1: 5 cotizaciones totales, 2 en estado Nuevo (PNL-1001 + SW-LEGACY-1)
    expect(kpiCards[0]).toHaveTextContent("Cotizaciones totales");
    expect(kpiCards[0]).toHaveTextContent("5");
    expect(kpiCards[0]).toHaveTextContent("2 en estado Nuevo");

    // KPI 2: Pipeline excluye PNL-1004 (Descartado $99M) y SW-LEGACY-1 (sin monto):
    // 4.000.000 + 6.000.000 + 8.000.000 = $18.000.000; promedio = $6.000.000
    expect(kpiCards[1]).toHaveTextContent("Pipeline estimado");
    expect(kpiCards[1]).toHaveTextContent("$18.000.000");
    expect(kpiCards[1]).toHaveTextContent("$6.000.000");
    expect(kpiCards[1]).not.toHaveTextContent("$99.000.000");

    // KPI 3: Potencia promedio sobre los 4 registros con kWp > 0:
    // (4.45 + 4.64 + 6.96 + 2.67) / 4 = 4.68 kWp; paneles: (10 + 8 + 12 + 6) / 4 = 9
    expect(kpiCards[2]).toHaveTextContent("Potencia promedio");
    expect(kpiCards[2]).toHaveTextContent("4,68 kWp");
    expect(kpiCards[2]).toHaveTextContent("9 paneles");

    // KPI 4: Visitas / Cerrados: 2 de 5 = 40%
    expect(kpiCards[3]).toHaveTextContent("Visitas / Cerrados");
    expect(kpiCards[3]).toHaveTextContent("40%");
    expect(kpiCards[3]).toHaveTextContent("2 de 5");

    // Todos los valores KPI tienen clase tabular-num
    kpiCards.forEach((card) => {
      expect(card.querySelector(".tabular-num")).not.toBeNull();
    });

    // 4 bloques analíticos
    expect(
      screen.getByRole("heading", { name: "Distribución por solución" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Porcentaje por tipo de techo" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Top comunas con mayor demanda" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: "Estética y distribuidoras eléctricas",
      }),
    ).toBeInTheDocument();

    // Gráfico 1: Dona SVG con los 3 colores oficiales (#2a7d81, #85ced1, #0c1317)
    const donutSvg = container.querySelector('[data-chart="solution-donut"]');
    expect(donutSvg).not.toBeNull();
    const segments = donutSvg?.querySelectorAll("circle[data-solution]");
    expect(segments?.length).toBe(3);
    expect(
      donutSvg?.querySelector('circle[data-solution="On-Grid"]'),
    ).toHaveAttribute("stroke", "#2a7d81");
    expect(
      donutSvg?.querySelector('circle[data-solution="Híbrido"]'),
    ).toHaveAttribute("stroke", "#85ced1");
    expect(
      donutSvg?.querySelector('circle[data-solution="Off-Grid"]'),
    ).toHaveAttribute("stroke", "#0c1317");

    // Gráfico 2: Techos incluye los 6 oficiales + "Otro / sin especificar" por registro heredado
    const roofBlock = container.querySelector('[data-chart="roof-bars"]')!;
    expect(roofBlock).toHaveTextContent("Teja chilena");
    expect(roofBlock).toHaveTextContent("Teja asfáltica");
    expect(roofBlock).toHaveTextContent("Zinc metálico");
    expect(roofBlock).toHaveTextContent("Teja de cemento");
    expect(roofBlock).toHaveTextContent("Losa de cemento");
    expect(roofBlock).toHaveTextContent("Pizarreño");
    expect(roofBlock).toHaveTextContent("Otro / sin especificar");

    // Gráfico 3: Top comunas (Las Condes primero con 2, luego empates en orden alfabético español)
    const comunasBlock = container.querySelector(
      '[data-chart="top-comunas"]',
    )!;
    const comunaLabels = Array.from(
      comunasBlock.querySelectorAll(".pnl-bar-label"),
    ).map((el) => el.textContent);
    expect(comunaLabels).toEqual([
      "Las Condes",
      "El Bosque",
      "Providencia",
      "Vitacura",
    ]);

    // Gráfico 4: Estética (2 Full Black vs 2 Monocristalino = 50% / 50%, 1 omitido) y distribuidoras (incluye Sin especificar)
    const aestheticsBlock = container.querySelector(
      '[data-chart="aesthetics-utilities"]',
    )!;
    expect(aestheticsBlock).toHaveTextContent("Alta prioridad estética (6–10)");
    expect(aestheticsBlock).toHaveTextContent(
      "Prioridad rendimiento (1–5 · 585W+)",
    );
    expect(aestheticsBlock).toHaveTextContent("50%");
    expect(aestheticsBlock).toHaveTextContent("Enel");
    expect(aestheticsBlock).toHaveTextContent("CGE");
    expect(aestheticsBlock).toHaveTextContent("Sin especificar");
  });

  it("maneja limpiamente 0 cotizaciones mostrando KPIs en 0/$0 sin NaN, estados vacíos en los 4 gráficos y aviso al exportar CSV (CL-3)", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <AdminPanelApp
        user={COMMERCIAL_ADMIN_USER}
        initialQuotes={[]}
        initialConfig={createDefaultPlatformConfig()}
      />,
    );

    const kpiCards = container.querySelectorAll(".pnl-kpi-card");
    expect(kpiCards).toHaveLength(4);
    expect(kpiCards[0]).toHaveTextContent("0");
    expect(kpiCards[1]).toHaveTextContent("$0");
    expect(kpiCards[2]).toHaveTextContent("0 kWp");
    expect(kpiCards[3]).toHaveTextContent("0%");

    // Ningún NaN o Infinity en toda la vista
    expect(container.textContent).not.toMatch(/NaN|Infinity/);

    // Estados vacíos visibles en los 4 bloques analíticos
    expect(
      container.querySelectorAll(".pnl-chart-empty").length,
    ).toBeGreaterThanOrEqual(4);

    // Exportar CSV con 0 filas muestra aviso determinista y no descarga
    await user.click(screen.getByRole("button", { name: /Exportar CSV/i }));
    expect(
      await screen.findByText(
        "No hay cotizaciones para exportar con los filtros actuales",
      ),
    ).toBeInTheDocument();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("cumple estrictamente Platino & Aqua Volt en CSS y TSX (0 colores retirados, sin text-transform uppercase, Aqua Ink Rule, >= 44px y <= 900px)", () => {
    const css = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/admin-panel.css"),
      "utf-8",
    );
    const panelTsx = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/AdminPanelApp.tsx"),
      "utf-8",
    );
    const dashboardTsx = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/AdminDashboardView.tsx"),
      "utf-8",
    );

    expect(findRetiredPaletteMatches(css)).toEqual([]);
    expect(findRetiredPaletteMatches(panelTsx)).toEqual([]);
    expect(findRetiredPaletteMatches(dashboardTsx)).toEqual([]);

    // Paleta oficial Platino & Aqua Volt presente
    expect(css).toMatch(/#0c1317/i);
    expect(css).toMatch(/#142026/i);
    expect(css).toMatch(/#edf1f4/i);
    expect(css).toMatch(/#ffffff/i);
    expect(css).toMatch(/#b6c2cc/i);
    expect(css).toMatch(/#64748b/i);
    expect(css).toMatch(/#2a7d81/i);
    expect(css).toMatch(/#216468/i);
    expect(css).toMatch(/#85ced1/i);
    expect(css).toMatch(/#04262b/i);

    // Reglas de diseño y accesibilidad
    expect(css).toMatch(/font-variant-numeric:\s*tabular-nums/i);
    expect(css).toMatch(/min-height:\s*44px/);
    expect(css).toMatch(/@media\s*\(\s*max-width:\s*900px\s*\)/);
    expect(css).toMatch(/:focus-visible/);
    expect(css).toMatch(/prefers-reduced-motion:\s*reduce/);
    expect(css).not.toMatch(/text-transform:\s*uppercase/i);
  });
});

function buildMultiPeriodQuotes(): NormalizedQuote[] {
  return [
    ...buildSampleQuotes(),
    ...normalizeQuotesList([
      {
        id: "PNL-2025-1",
        createdAt: "2025-04-15T16:00:00.000Z",
        status: "Contactado",
        ubicacion: {
          comuna: "Ñuñoa",
          address: "Av. Irarrázaval 2400",
          lat: -33.454,
          lng: -70.605,
          utility: "Enel",
        },
        sistema: "On-Grid",
        techo: "teja-chilena",
        estetica: 7,
        calculo: {
          panels: 8,
          panelWatts: 445,
          panelType: "Full Black 445W",
          kwp: 3.56,
          totalCostClp: 3500000,
          monthlyBenefitClp: 75000,
        },
        contacto: {
          nombre: "Andrea Soto",
          telefono: "+56977778888",
          email: "andrea@example.com",
        },
      },
    ]),
  ];
}

describe("AdminPanelApp — Filtro de Mes y Año sincronizado (Spec 014 T4)", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("inicia en 'Todos los años' y 'Todos los meses' mostrando el histórico completo y los años disponibles en orden descendente (RF-1, RF-2, RF-3)", () => {
    const quotes = buildMultiPeriodQuotes();
    render(
      <AdminPanelApp
        user={COMMERCIAL_ADMIN_USER}
        initialQuotes={quotes}
        initialConfig={createDefaultPlatformConfig()}
      />,
    );

    const periodRegion = screen.getByRole("region", {
      name: /Filtro por per[ií]odo/i,
    });
    const yearSelect = within(periodRegion).getByLabelText("Año");
    const monthSelect = within(periodRegion).getByLabelText("Mes");

    expect(yearSelect).toHaveValue("all");
    expect(monthSelect).toHaveValue("all");
    expect(within(periodRegion).getByText("Histórico completo")).toBeInTheDocument();
    expect(
      within(periodRegion).queryByRole("button", {
        name: /Ver todo el hist[oó]rico/i,
      }),
    ).toBeNull();

    const yearOptions = Array.from(
      yearSelect.querySelectorAll("option"),
    ).map((opt) => opt.value);
    expect(yearOptions[0]).toBe("all");
    expect(yearOptions).toContain("2026");
    expect(yearOptions).toContain("2025");
    expect(yearOptions.indexOf("2026")).toBeLessThan(
      yearOptions.indexOf("2025"),
    );

    const nav = screen.getByRole("navigation", {
      name: /Navegaci[oó]n del panel/i,
    });
    const expectedNewCount = quotes.filter((q) => q.status === "Nuevo").length;
    expect(
      within(nav).getByRole("button", { name: /Base de cotizaciones/i }),
    ).toHaveTextContent(String(expectedNewCount));
  });

  it("sincroniza el período seleccionado entre Resumen y estadísticas, Base de cotizaciones y el contador lateral (RF-6)", async () => {
    const user = userEvent.setup();
    const quotes = buildMultiPeriodQuotes();

    const { container } = render(
      <AdminPanelApp
        user={COMMERCIAL_ADMIN_USER}
        initialQuotes={quotes}
        initialConfig={createDefaultPlatformConfig()}
      />,
    );

    const periodRegion = screen.getByRole("region", {
      name: /Filtro por per[ií]odo/i,
    });
    await user.selectOptions(within(periodRegion).getByLabelText("Año"), "2026");
    await user.selectOptions(within(periodRegion).getByLabelText("Mes"), "12");

    expect(within(periodRegion).getByText("Diciembre 2026")).toBeInTheDocument();

    // Contador lateral actualizado a 1 (solo las cotizaciones en estado Nuevo de Diciembre 2026)
    const nav = screen.getByRole("navigation", {
      name: /Navegaci[oó]n del panel/i,
    });
    expect(
      within(nav).getByRole("button", { name: /Base de cotizaciones/i }),
    ).toHaveTextContent("1");

    // KPIs de Resumen y estadísticas recalculados sobre las 4 de Diciembre 2026
    const kpiCards = container.querySelectorAll(".pnl-kpi-card");
    expect(kpiCards[0]).toHaveTextContent("4");
    expect(kpiCards[0]).toHaveTextContent("1 en estado Nuevo");
    expect(kpiCards[1]).toHaveTextContent("$18.000.000");

    // Cambiar a Base de cotizaciones conserva Diciembre 2026 y muestra denominador explícito
    await user.click(
      within(nav).getByRole("button", { name: /Base de cotizaciones/i }),
    );

    const leadsPeriodRegion = screen.getByRole("region", {
      name: /Filtro por per[ií]odo/i,
    });
    expect(within(leadsPeriodRegion).getByLabelText("Año")).toHaveValue("2026");
    expect(within(leadsPeriodRegion).getByLabelText("Mes")).toHaveValue("12");
    expect(
      screen.getByText(/Mostrando 4 de 4 cotizaciones en Diciembre 2026/i),
    ).toBeInTheDocument();

    const rows = container.querySelectorAll("tbody tr");
    expect(rows).toHaveLength(4);
    expect(container.textContent).not.toContain("PNL-2025-1");
    expect(container.textContent).not.toContain("SW-LEGACY-1");

    // Cambiar a Año 2025 desde Base de cotizaciones y volver a Resumen
    await user.selectOptions(
      within(leadsPeriodRegion).getByLabelText("Año"),
      "2025",
    );
    await user.selectOptions(
      within(leadsPeriodRegion).getByLabelText("Mes"),
      "all",
    );

    expect(within(leadsPeriodRegion).getByText("Año 2025")).toBeInTheDocument();
    const expected2025New = quotes.filter(
      (q) => q.createdAt.startsWith("2025") && q.status === "Nuevo",
    ).length;
    const leadsNavBtn2025 = within(nav).getByRole("button", {
      name: /Base de cotizaciones/i,
    });
    if (expected2025New > 0) {
      expect(leadsNavBtn2025).toHaveTextContent(String(expected2025New));
    } else {
      expect(leadsNavBtn2025.querySelector(".pnl-admin-nav-count")).toBeNull();
    }
    expect(
      screen.getByText(/Mostrando 1 de 1 cotizaci[oó]n en A[ñn]o 2025/i),
    ).toBeInTheDocument();

    await user.click(
      within(nav).getByRole("button", { name: /Resumen y estad[ií]sticas/i }),
    );
    const kpiCards2025 = container.querySelectorAll(".pnl-kpi-card");
    expect(kpiCards2025[0]).toHaveTextContent("1");
    expect(kpiCards2025[1]).toHaveTextContent("$3.500.000");
  });

  it("al elegir un mes desde 'Todos los años' fija automáticamente el año actual y al volver a 'Todos los años' limpia el mes (RF-4, CL-1, CL-2)", async () => {
    const user = userEvent.setup();
    const quotes = buildMultiPeriodQuotes();
    const currentChileYear = getCurrentChileYear();

    render(
      <AdminPanelApp
        user={COMMERCIAL_ADMIN_USER}
        initialQuotes={quotes}
        initialConfig={createDefaultPlatformConfig()}
      />,
    );

    const periodRegion = screen.getByRole("region", {
      name: /Filtro por per[ií]odo/i,
    });
    const yearSelect = within(periodRegion).getByLabelText("Año");
    const monthSelect = within(periodRegion).getByLabelText("Mes");

    // CL-1: elegir directamente "Marzo" estando en "Todos los años"
    await user.selectOptions(monthSelect, "3");
    expect(yearSelect).toHaveValue(String(currentChileYear));
    expect(monthSelect).toHaveValue("3");
    expect(
      within(periodRegion).getByText(`Marzo ${currentChileYear}`),
    ).toBeInTheDocument();

    // CL-2: volver año a "Todos los años" restablece mes a "Todos los meses"
    await user.selectOptions(yearSelect, "all");
    expect(yearSelect).toHaveValue("all");
    expect(monthSelect).toHaveValue("all");
    expect(
      within(periodRegion).getByText("Histórico completo"),
    ).toBeInTheDocument();
  });

  it("oculta el selector en Control de plataforma, conserva el período en memoria al volver y no filtra el Registro de auditoría (RF-1, RF-11)", async () => {
    const user = userEvent.setup();
    const quotes = buildMultiPeriodQuotes();
    const auditEntries: AuditEntry[] = [
      ...SAMPLE_AUDIT,
      {
        id: "aud-2025",
        timestamp: "2025-04-15T16:10:00.000Z",
        actorId: SUPER_ADMIN_USER.id,
        actorName: SUPER_ADMIN_USER.name,
        actorRole: SUPER_ADMIN_USER.role,
        action: "Actualizó tarifas históricas 2025",
      },
    ];

    render(
      <AdminPanelApp
        user={SUPER_ADMIN_USER}
        initialQuotes={quotes}
        initialConfig={createDefaultPlatformConfig()}
        initialAccounts={SAMPLE_ACCOUNTS}
        initialAudit={auditEntries}
      />,
    );

    const periodRegion = screen.getByRole("region", {
      name: /Filtro por per[ií]odo/i,
    });
    await user.selectOptions(within(periodRegion).getByLabelText("Año"), "2026");
    await user.selectOptions(within(periodRegion).getByLabelText("Mes"), "12");
    expect(within(periodRegion).getByText("Diciembre 2026")).toBeInTheDocument();

    const nav = screen.getByRole("navigation", {
      name: /Navegaci[oó]n del panel/i,
    });

    // Administradores y roles: sin selector de período
    await user.click(
      within(nav).getByRole("button", { name: /Administradores y roles/i }),
    );
    expect(
      screen.queryByRole("region", { name: /Filtro por per[ií]odo/i }),
    ).toBeNull();

    // Precios y tarifas: sin selector de período
    await user.click(
      within(nav).getByRole("button", { name: /Precios y tarifas/i }),
    );
    expect(
      screen.queryByRole("region", { name: /Filtro por per[ií]odo/i }),
    ).toBeNull();

    // Auditoría y plataforma: sin selector de período y muestra eventos de 2025 y 2026 sin recorte
    await user.click(
      within(nav).getByRole("button", { name: /Auditor[ií]a y plataforma/i }),
    );
    expect(
      screen.queryByRole("region", { name: /Filtro por per[ií]odo/i }),
    ).toBeNull();
    expect(
      screen.getByText("Inició sesión en el panel"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Actualizó tarifas históricas 2025"),
    ).toBeInTheDocument();

    // Al volver a Operación comercial se conserva Diciembre 2026 en memoria
    await user.click(
      within(nav).getByRole("button", { name: /Resumen y estad[ií]sticas/i }),
    );
    const restoredRegion = screen.getByRole("region", {
      name: /Filtro por per[ií]odo/i,
    });
    expect(within(restoredRegion).getByLabelText("Año")).toHaveValue("2026");
    expect(within(restoredRegion).getByLabelText("Mes")).toHaveValue("12");
    expect(
      within(restoredRegion).getByText("Diciembre 2026"),
    ).toBeInTheDocument();
  });

  it("conserva el período activo al editar el estado comercial de una cotización y actualiza KPIs en vivo (RF-7)", async () => {
    const user = userEvent.setup();
    const quotes = buildMultiPeriodQuotes();

    vi.mocked(globalThis.fetch).mockImplementation(async (input) => {
      const url = typeof input === "string" ? input : String(input);
      if (url.includes("/api/admin/cotizaciones/PNL-1001")) {
        const updated = {
          ...quotes.find((q) => q.id === "PNL-1001")!,
          status: "Cerrado" as const,
        };
        return new Response(JSON.stringify({ ok: true, quote: updated }), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        });
      }
      return new Response(JSON.stringify({ ok: true, entries: [] }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      });
    });

    const { container } = render(
      <AdminPanelApp
        user={COMMERCIAL_ADMIN_USER}
        initialQuotes={quotes}
        initialConfig={createDefaultPlatformConfig()}
      />,
    );

    const periodRegion = screen.getByRole("region", {
      name: /Filtro por per[ií]odo/i,
    });
    await user.selectOptions(within(periodRegion).getByLabelText("Año"), "2026");
    await user.selectOptions(within(periodRegion).getByLabelText("Mes"), "12");

    const nav = screen.getByRole("navigation", {
      name: /Navegaci[oó]n del panel/i,
    });
    await user.click(
      within(nav).getByRole("button", { name: /Base de cotizaciones/i }),
    );

    const statusSelect = screen.getByLabelText("Estado de Martín Silva");
    await user.selectOptions(statusSelect, "Cerrado");

    await waitFor(() => {
      expect(statusSelect).toHaveValue("Cerrado");
    });

    // El período sigue en Diciembre 2026
    const leadsPeriodRegion = screen.getByRole("region", {
      name: /Filtro por per[ií]odo/i,
    });
    expect(within(leadsPeriodRegion).getByLabelText("Año")).toHaveValue("2026");
    expect(within(leadsPeriodRegion).getByLabelText("Mes")).toHaveValue("12");

    // En Resumen y estadísticas, Visitas / Cerrados sube de 2/4 (50%) a 3/4 (75%)
    await user.click(
      within(nav).getByRole("button", { name: /Resumen y estad[ií]sticas/i }),
    );
    const kpiCards = container.querySelectorAll(".pnl-kpi-card");
    expect(kpiCards[3]).toHaveTextContent("75%");
    expect(kpiCards[3]).toHaveTextContent("3 de 4");
  });

  it("muestra estados vacíos diferenciados por período en Resumen y Base de cotizaciones y permite restablecer en 1 clic (RF-8, RF-9, CL-3)", async () => {
    const user = userEvent.setup();
    const quotes = buildMultiPeriodQuotes();

    const { container } = render(
      <AdminPanelApp
        user={COMMERCIAL_ADMIN_USER}
        initialQuotes={quotes}
        initialConfig={createDefaultPlatformConfig()}
      />,
    );

    const periodRegion = screen.getByRole("region", {
      name: /Filtro por per[ií]odo/i,
    });
    await user.selectOptions(within(periodRegion).getByLabelText("Año"), "2026");
    await user.selectOptions(within(periodRegion).getByLabelText("Mes"), "1");

    // Resumen y estadísticas: KPIs en 0/$0/0 kWp/0%, sin NaN, mensajes específicos del período
    const kpiCards = container.querySelectorAll(".pnl-kpi-card");
    expect(kpiCards[0]).toHaveTextContent("0");
    expect(kpiCards[1]).toHaveTextContent("$0");
    expect(kpiCards[2]).toHaveTextContent("0 kWp");
    expect(kpiCards[3]).toHaveTextContent("0%");
    expect(container.textContent).not.toMatch(/NaN|Infinity/);

    const emptyBlocks = container.querySelectorAll(".pnl-chart-empty");
    expect(emptyBlocks.length).toBeGreaterThanOrEqual(4);
    emptyBlocks.forEach((block) => {
      expect(block.textContent).toContain("Enero 2026");
    });

    // Restablecer en 1 clic desde Resumen y estadísticas
    await user.click(
      within(periodRegion).getByRole("button", {
        name: /Ver todo el hist[oó]rico/i,
      }),
    );
    expect(within(periodRegion).getByLabelText("Año")).toHaveValue("all");
    expect(within(periodRegion).getByLabelText("Mes")).toHaveValue("all");
    expect(container.querySelectorAll(".pnl-kpi-card")[0]).toHaveTextContent(
      String(quotes.length),
    );

    // Volver a seleccionar Enero 2026 y revisar estado vacío en Base de cotizaciones
    await user.selectOptions(within(periodRegion).getByLabelText("Año"), "2026");
    await user.selectOptions(within(periodRegion).getByLabelText("Mes"), "1");

    const nav = screen.getByRole("navigation", {
      name: /Navegaci[oó]n del panel/i,
    });
    await user.click(
      within(nav).getByRole("button", { name: /Base de cotizaciones/i }),
    );

    expect(
      screen.getByText(/Mostrando 0 de 0 cotizaciones en Enero 2026/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", {
        name: /Sin cotizaciones registradas en Enero 2026/i,
      }),
    ).toBeInTheDocument();

    // "Limpiar filtros" visible y funcional cuando solo hay período activo
    const clearButtons = screen.getAllByRole("button", {
      name: /Limpiar filtros/i,
    });
    expect(clearButtons.length).toBeGreaterThanOrEqual(1);
    await user.click(clearButtons[0]);

    const restoredPeriodRegion = screen.getByRole("region", {
      name: /Filtro por per[ií]odo/i,
    });
    expect(within(restoredPeriodRegion).getByLabelText("Año")).toHaveValue(
      "all",
    );
    expect(within(restoredPeriodRegion).getByLabelText("Mes")).toHaveValue(
      "all",
    );
    expect(
      screen.getByText(
        new RegExp(`Mostrando ${quotes.length} de ${quotes.length} cotizaciones`, "i"),
      ),
    ).toBeInTheDocument();
  });

  it("envía year y month al exportar CSV desde Resumen y combinados con filtros desde Base de cotizaciones, y evita descarga ante 0 filas (RF-10, CL-3, CL-8)", async () => {
    const user = userEvent.setup();
    const quotes = buildMultiPeriodQuotes();

    vi.mocked(globalThis.fetch).mockImplementation(async () => {
      return new Response("\uFEFFFolio\nPNL-1001\n", {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition":
            'attachment; filename="panelios-cotizaciones-2026-12.csv"',
        },
      });
    });

    render(
      <AdminPanelApp
        user={COMMERCIAL_ADMIN_USER}
        initialQuotes={quotes}
        initialConfig={createDefaultPlatformConfig()}
      />,
    );

    const periodRegion = screen.getByRole("region", {
      name: /Filtro por per[ií]odo/i,
    });
    await user.selectOptions(within(periodRegion).getByLabelText("Año"), "2026");
    await user.selectOptions(within(periodRegion).getByLabelText("Mes"), "12");

    // 1. Exportar CSV desde Resumen y estadísticas → ?year=2026&month=12
    await user.click(screen.getByRole("button", { name: /Exportar CSV/i }));
    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith(
        "/api/admin/cotizaciones/export?year=2026&month=12",
        { method: "GET" },
      );
    });

    // 2. Ir a Base de cotizaciones, agregar filtro de solución + búsqueda → intersección
    const nav = screen.getByRole("navigation", {
      name: /Navegaci[oó]n del panel/i,
    });
    await user.click(
      within(nav).getByRole("button", { name: /Base de cotizaciones/i }),
    );
    await user.selectOptions(screen.getByLabelText("Solución"), "On-Grid");
    await user.type(screen.getByLabelText("Buscar cotizaciones"), "Las Condes");

    vi.mocked(globalThis.fetch).mockClear();
    await user.click(screen.getByRole("button", { name: /Exportar CSV/i }));

    await waitFor(() => {
      const firstCallUrl = String(vi.mocked(globalThis.fetch).mock.calls[0]?.[0]);
      const parsed = new URL(firstCallUrl, "http://localhost");
      expect(parsed.pathname).toBe("/api/admin/cotizaciones/export");
      expect(parsed.searchParams.get("year")).toBe("2026");
      expect(parsed.searchParams.get("month")).toBe("12");
      expect(parsed.searchParams.get("system")).toBe("On-Grid");
      expect(parsed.searchParams.get("q")).toBe("Las Condes");
    });

    // 3. Período vacío (Enero 2026) → aviso determinista y sin fetch
    const leadsPeriodRegion = screen.getByRole("region", {
      name: /Filtro por per[ií]odo/i,
    });
    await user.selectOptions(within(leadsPeriodRegion).getByLabelText("Mes"), "1");
    vi.mocked(globalThis.fetch).mockClear();

    await user.click(screen.getByRole("button", { name: /Exportar CSV/i }));
    expect(
      await screen.findByText(
        "No hay cotizaciones para exportar con los filtros actuales",
      ),
    ).toBeInTheDocument();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("permite alternar Resumen y estadísticas entre Cotizaciones iniciales e Instalaciones aprobadas", async () => {
    const user = userEvent.setup();
    const mixedQuotes = normalizeQuotesList([
      {
        id: "PNL-2001",
        createdAt: "2026-12-10T10:00:00.000Z",
        status: "Cerrado",
        sistema: "Híbrido",
        techo: "teja-chilena",
        ubicacion: { comuna: "Las Condes", utility: "Enel" },
        calculo: {
          panels: 10,
          panelWatts: 585,
          kwp: 5.85,
          totalCostClp: 7800000,
        },
        contacto: { nombre: "Cliente Finalizado", email: "c1@example.com" },
        initialSnapshot: {
          nombre: "Cliente Finalizado",
          telefono: "+56911112222",
          email: "c1@example.com",
          comuna: "Las Condes",
          direccion: "Apoquindo 100",
          utility: "Enel",
          techo: "Teja chilena",
          sistema: "On-Grid",
          panels: 6,
          panelWatts: 585,
          panelType: "Monocristalino",
          kwp: 3.51,
          estKwhMonth: 450,
          inverterLabel: "Inversor On-Grid 5 kW",
          batteryCount: 0,
          batteryKwh: 0,
          totalCostClp: 4200000,
          monthlyBenefitClp: 80000,
          annualSavingsClp: 960000,
        },
        finalProposal: {
          origin: "cotizador",
          status: "final",
          stage: "Instalada",
          finalCostClp: 7800000,
          paymentMethod: "Transferencia bancaria (10 % dcto · 75 % / 25 %)",
          validityDays: 15,
          scopeNotes: "",
          createdAt: "2026-12-11T10:00:00.000Z",
          updatedAt: "2026-12-11T10:00:00.000Z",
          updatedByName: "Camila Rojas",
        },
      },
      {
        id: "PNL-2002",
        createdAt: "2026-12-12T10:00:00.000Z",
        status: "Nuevo",
        sistema: "On-Grid",
        techo: "zinc-metalico",
        ubicacion: { comuna: "Ñuñoa", utility: "Enel" },
        calculo: {
          panels: 6,
          panelWatts: 585,
          kwp: 3.51,
          totalCostClp: 3800000,
        },
        contacto: { nombre: "Lead Nuevo", email: "c2@example.com" },
      },
    ]);

    render(
      <AdminPanelApp
        user={COMMERCIAL_ADMIN_USER}
        initialQuotes={mixedQuotes}
        initialConfig={createDefaultPlatformConfig()}
      />,
    );

    const switcher = screen.getByRole("tablist", {
      name: /Cambiar vista entre cotizaciones e instalaciones/i,
    });
    const quotesTab = within(switcher).getByRole("tab", {
      name: /Cotizaciones/i,
    });
    const installsTab = within(switcher).getByRole("tab", {
      name: /Instalaciones/i,
    });

    expect(quotesTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Cotizaciones totales")).toBeInTheDocument();
    // En Cotizaciones usa el snapshot inicial (4.200.000 + 3.800.000 = 8.000.000)
    expect(screen.getByText("$8.000.000")).toBeInTheDocument();

    await user.click(installsTab);
    expect(installsTab).toHaveAttribute("aria-selected", "true");
    expect(screen.getByText("Instalaciones totales")).toBeInTheDocument();
    expect(screen.getByText("Facturación final")).toBeInTheDocument();
    expect(screen.getByText("Obras instaladas")).toBeInTheDocument();
    expect(screen.getByText("$7.800.000")).toBeInTheDocument();
  });
});
