import fs from "node:fs";
import path from "node:path";
import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminLeadsView } from "@/components/AdminLeadsView";
import { AdminPanelApp } from "@/components/AdminPanelApp";
import { createDefaultPlatformConfig } from "@/lib/admin-config-logic";
import { normalizeQuotesList } from "@/lib/admin-quotes-logic";
import type {
  NormalizedQuote,
  PublicAdminAccount,
  QuoteFilters,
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

function buildSampleQuotes(): NormalizedQuote[] {
  return normalizeQuotesList([
    {
      id: "PNL-2001",
      createdAt: "2026-12-07T15:30:00.000Z",
      status: "Nuevo",
      notes: "Llamar después de las 18:00.",
      owner: "owner",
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
      consumo: {
        billClp: 145000,
        kwhMonth: 588,
      },
      calculo: {
        panels: 10,
        panelWatts: 445,
        panelType: "Full Black 445W",
        kwp: 4.45,
        inverterLabel: "Inversor On-Grid 5 kW",
        batteryCount: 0,
        totalCostClp: 4000000,
        monthlyBenefitClp: 95000,
        annualSavingsClp: 1140000,
        paybackYears: 3.5,
      },
      contacto: {
        nombre: "Martín Silva",
        telefono: "+56 9 1111 2222",
        email: "martin@example.com",
      },
    },
    {
      id: "PNL-2002",
      createdAt: "2026-12-06T11:15:00.000Z",
      status: "Contactado",
      notes: "",
      owner: "third",
      ubicacion: {
        comuna: "Ñuñoa",
        address: "Calle José Domingo Cañas 1900",
        lat: -33.457,
        lng: -70.611,
        utility: "Enel",
      },
      sistema: "Híbrido",
      techo: "teja-asfaltica",
      estetica: 4,
      consumo: {
        billClp: 190000,
        kwhMonth: 770,
      },
      calculo: {
        panels: 8,
        panelWatts: 580,
        panelType: "Tier 1 Monocristalino 580W",
        kwp: 4.64,
        inverterLabel: "Inversor Híbrido 5 kW",
        batteryCount: 1,
        batteryKwh: 6,
        totalCostClp: 6000000,
        monthlyBenefitClp: 115000,
        annualSavingsClp: 1380000,
        paybackYears: 4.3,
      },
      contacto: {
        nombre: "Sofía Pérez",
        telefono: "+56933334444",
        email: "sofia@example.com",
      },
    },
    {
      id: "PNL-2003",
      createdAt: "2026-12-05T09:00:00.000Z",
      status: "Visita técnica",
      notes: "Techo plano con acceso por escalera.",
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
        inverterLabel: "Inversor Off-Grid 8 kW",
        batteryCount: 2,
        batteryKwh: 12,
        totalCostClp: 8000000,
        monthlyBenefitClp: 130000,
      },
      contacto: {
        nombre: "Daniel Ayala",
        telefono: "+56942962046",
        email: "daniel@example.com",
      },
    },
    {
      // Registro histórico heredado sin coordenadas válidas ni cálculo ni distribuidora
      id: "SW-LEGACY-9",
      createdAt: "2026-11-27T05:10:16.562Z",
      status: "Aún sin contactar",
      nombre: "Registro Histórico",
      telefono: "+56998765432",
      email: "historico@example.com",
      comuna: "Providencia",
      direccion: "Av. Providencia 1200",
      tipoTecho: "teja",
      tipoSistema: "hibrido",
    },
  ]);
}

async function openLeadsView(
  quotes: NormalizedQuote[] = buildSampleQuotes(),
) {
  const user = userEvent.setup();
  const rendered = render(
    <AdminPanelApp
      user={COMMERCIAL_ADMIN_USER}
      initialQuotes={quotes}
      initialConfig={createDefaultPlatformConfig()}
    />,
  );

  const nav = screen.getByRole("navigation", { name: /Navegaci[oó]n del panel/i });
  await user.click(
    within(nav).getByRole("button", { name: /Base de cotizaciones/i }),
  );

  return { user, ...rendered };
}

describe("AdminLeadsView & AdminLeadDrawer — Vista 2 Base de cotizaciones (Spec 009 T8)", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("muestra cotizaciones en orden cronológico inverso con todas las columnas requeridas y normalización de registros históricos (RF-17, RF-19, CL-4)", async () => {
    await openLeadsView();

    const table = screen.getByRole("table", {
      name: /Listado de cotizaciones/i,
    });
    const headers = within(table)
      .getAllByRole("columnheader")
      .map((th) => th.textContent?.trim());

    expect(headers).toEqual([
      "Fecha",
      "Cliente",
      "Comuna / Distribuidora",
      "Techo",
      "Solución",
      "Instalación",
      "Estimación CLP",
      "Estado",
      "Acciones",
    ]);

    const bodyRows = within(table).getAllByRole("row").slice(1);
    expect(bodyRows).toHaveLength(4);

    // Orden cronológico inverso (más reciente primero)
    expect(bodyRows[0]).toHaveTextContent("Martín Silva");
    expect(bodyRows[0]).toHaveTextContent("PNL-2001");
    expect(bodyRows[0]).toHaveTextContent("martin@example.com");
    expect(bodyRows[0]).toHaveTextContent("Las Condes");
    expect(bodyRows[0]).toHaveTextContent("Enel");
    expect(bodyRows[0]).toHaveTextContent("Teja chilena");
    expect(bodyRows[0]).toHaveTextContent("On-Grid");
    expect(bodyRows[0]).toHaveTextContent("10 paneles");
    expect(bodyRows[0]).toHaveTextContent("4,45 kWp");
    expect(bodyRows[0]).toHaveTextContent("$4.000.000");

    // Fila con baterías
    expect(bodyRows[2]).toHaveTextContent("Daniel Ayala");
    expect(bodyRows[2]).toHaveTextContent("Off-Grid");
    expect(bodyRows[2]).toHaveTextContent("2 baterías");
    expect(bodyRows[2]).toHaveTextContent("$8.000.000");

    // Registro histórico heredado normalizado con "—" en faltantes
    expect(bodyRows[3]).toHaveTextContent("Registro Histórico");
    expect(bodyRows[3]).toHaveTextContent("SW-LEGACY-9");
    expect(bodyRows[3]).toHaveTextContent("Sin especificar");
    expect(bodyRows[3]).toHaveTextContent("Otro / sin especificar");
    expect(bodyRows[3]).toHaveTextContent("Híbrido");
    expect(bodyRows[3]).toHaveTextContent("—");

    const legacySelect = within(bodyRows[3]).getByRole("combobox");
    expect(legacySelect).toHaveValue("Nuevo");
    expect(within(legacySelect).getAllByRole("option")).toHaveLength(5);
  });

  it("filtra en vivo combinando texto (folio, teléfono sin formato, tildes), solución, techo y estado, y permite limpiar filtros (RF-18, CL-3)", async () => {
    const { user } = await openLeadsView();

    const searchInput = screen.getByRole("searchbox", {
      name: /Buscar cotizaciones/i,
    });
    const systemSelect = screen.getByLabelText(/^Soluci[oó]n$/i);
    const roofSelect = screen.getByLabelText(/^Tipo de techo$/i);
    const statusSelect = screen.getByLabelText(/^Estado comercial$/i);

    // Sin filtros activos, el botón "Limpiar filtros" no aparece
    expect(
      screen.queryByRole("button", { name: /Limpiar filtros/i }),
    ).toBeNull();

    // Opción "Otro / sin especificar" presente porque existe SW-LEGACY-9
    expect(
      within(roofSelect).getByRole("option", { name: "Otro / sin especificar" }),
    ).toBeInTheDocument();

    // 1) Búsqueda por folio
    fireEvent.change(searchInput, { target: { value: "SW-LEGACY-9" } });
    expect(screen.getAllByRole("row").slice(1)).toHaveLength(1);
    expect(screen.getByText("Registro Histórico")).toBeInTheDocument();

    // Botón limpiar filtros ahora visible y funcional
    await user.click(screen.getByRole("button", { name: /Limpiar filtros/i }));
    expect(searchInput).toHaveValue("");
    expect(screen.getAllByRole("row").slice(1)).toHaveLength(4);

    // 2) Búsqueda por teléfono sin espacios (Martín tiene "+56 9 1111 2222")
    fireEvent.change(searchInput, { target: { value: "911112222" } });
    expect(screen.getAllByRole("row").slice(1)).toHaveLength(1);
    expect(screen.getByText("Martín Silva")).toBeInTheDocument();

    // 3) Búsqueda sin tildes por comuna ("nunoa" -> "Ñuñoa")
    fireEvent.change(searchInput, { target: { value: "nunoa" } });
    expect(screen.getAllByRole("row").slice(1)).toHaveLength(1);
    expect(screen.getByText("Sofía Pérez")).toBeInTheDocument();

    // 4) Combinación con selectores -> 0 resultados -> estado vacío claro
    await user.selectOptions(systemSelect, "Off-Grid");
    expect(
      screen.getByText(/No hay cotizaciones que coincidan con los filtros/i),
    ).toBeInTheDocument();

    // Limpiar filtros restaura las 4 filas
    const clearButtons = screen.getAllByRole("button", {
      name: /Limpiar filtros/i,
    });
    await user.click(clearButtons[0]);
    expect(screen.getAllByRole("row").slice(1)).toHaveLength(4);

    // 5) Filtro por estado y techo combinados
    await user.selectOptions(statusSelect, "Visita técnica");
    await user.selectOptions(roofSelect, "Losa de cemento");
    expect(screen.getAllByRole("row").slice(1)).toHaveLength(1);
    expect(screen.getByText("Daniel Ayala")).toBeInTheDocument();
  });

  it("oculta la opción 'Otro / sin especificar' en el filtro de techo cuando no existen registros en esa categoría (RF-18)", () => {
    const quotesWithoutLegacy = buildSampleQuotes().filter(
      (q) => q.id !== "SW-LEGACY-9",
    );
    const filters: QuoteFilters = {
      query: "",
      sistema: "Todas",
      techo: "Todos",
      status: "Todos",
    };

    render(
      <AdminLeadsView
        quotes={quotesWithoutLegacy}
        filters={filters}
        onFiltersChange={vi.fn()}
        onUpdateStatus={vi.fn().mockResolvedValue({ ok: true })}
        onSaveNotes={vi.fn().mockResolvedValue({ ok: true })}
      />,
    );

    const roofSelect = screen.getByLabelText(/^Tipo de techo$/i);
    expect(
      within(roofSelect).queryByRole("option", {
        name: "Otro / sin especificar",
      }),
    ).toBeNull();
  });

  it("actualiza el estado comercial en línea, persiste vía PATCH y refleja el cambio en vivo en Resumen y estadísticas (RF-20)", async () => {
    const quotes = buildSampleQuotes();
    const updatedQuote: NormalizedQuote = {
      ...quotes[0],
      status: "Descartado",
    };

    vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, quote: updatedQuote }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const { user } = await openLeadsView(quotes);

    const martinSelect = screen.getByRole("combobox", {
      name: /Estado de Mart[ií]n Silva/i,
    });
    expect(martinSelect).toHaveValue("Nuevo");

    await user.selectOptions(martinSelect, "Descartado");

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith(
        "/api/admin/cotizaciones/PNL-2001",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ status: "Descartado" }),
        }),
      );
    });

    expect(martinSelect).toHaveValue("Descartado");

    // Volver al Dashboard y comprobar que el Pipeline excluye los $4.000.000 de PNL-2001 ahora Descartado:
    // Antes: 4M + 6M + 8M = $18.000.000 -> Ahora: 6M + 8M = $14.000.000
    const nav = screen.getByRole("navigation", { name: /Navegaci[oó]n del panel/i });
    await user.click(
      within(nav).getByRole("button", { name: /Resumen y estad[ií]sticas/i }),
    );
    expect(screen.getByText("$14.000.000")).toBeInTheDocument();
  });

  it("revierte el cambio de estado optimista y muestra role='alert' si el servidor falla al actualizar el estado (RF-20, CL-10)", async () => {
    vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          ok: false,
          error: "Error interno al guardar el estado.",
        }),
        { status: 500, headers: { "Content-Type": "application/json" } },
      ),
    );

    const { user } = await openLeadsView();

    const martinSelect = screen.getByRole("combobox", {
      name: /Estado de Mart[ií]n Silva/i,
    });
    expect(martinSelect).toHaveValue("Nuevo");

    await user.selectOptions(martinSelect, "Cerrado");

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/Error interno al guardar el estado/i);

    // Reversión optimista al último valor confirmado ("Nuevo")
    expect(martinSelect).toHaveValue("Nuevo");
  });

  it("redirige a /ingresar si el PATCH de estado responde 401 (sesión expirada)", async () => {
    vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: false, error: "No autorizado" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const { user } = await openLeadsView();

    const martinSelect = screen.getByRole("combobox", {
      name: /Estado de Mart[ií]n Silva/i,
    });
    await user.selectOptions(martinSelect, "Contactado");

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/ingresar");
      expect(mockRefresh).toHaveBeenCalledTimes(1);
    });
  });

  it("abre el drawer accesible con ficha completa, enlace externo a Google Maps condicionado a coordenadas válidas, y cierra por Escape/backdrop/botón (RF-21, RNF-3, CL-4)", async () => {
    const { user, container } = await openLeadsView();

    // 1) Abrir detalle de cotización con coordenadas válidas (PNL-2001)
    const table = screen.getByRole("table", { name: /Listado de cotizaciones/i });
    const rows = within(table).getAllByRole("row").slice(1);
    await user.click(
      within(rows[0]).getByRole("button", { name: /^Ficha$/i }),
    );

    const dialog = screen.getByRole("dialog");
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveTextContent("PNL-2001");
    expect(dialog).toHaveTextContent("Martín Silva");
    expect(dialog).toHaveTextContent("+56 9 1111 2222");
    expect(dialog).toHaveTextContent("martin@example.com");
    expect(dialog).toHaveTextContent("Propietario");
    expect(dialog).toHaveTextContent("Las Condes");
    expect(dialog).toHaveTextContent("Enel");
    expect(dialog).toHaveTextContent("Av. Apoquindo 4500");
    expect(dialog).toHaveTextContent("Full Black 445W");
    expect(dialog).toHaveTextContent("Inversor On-Grid 5 kW");
    expect(dialog).toHaveTextContent("8 / 10");
    expect(dialog).toHaveTextContent("$145.000");
    expect(dialog).toHaveTextContent("$95.000");
    expect(dialog).toHaveTextContent("$4.000.000");

    const mapsLink = within(dialog).getByRole("link", {
      name: /Ver techo en Google Maps/i,
    });
    expect(mapsLink).toHaveAttribute(
      "href",
      "https://www.google.com/maps?q=-33.4117,-70.5669&t=k",
    );
    expect(mapsLink).toHaveAttribute("target", "_blank");
    expect(mapsLink).toHaveAttribute("rel", "noopener noreferrer");

    // Cierre por tecla Escape
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();

    // 2) Abrir detalle de registro histórico SIN coordenadas válidas (SW-LEGACY-9)
    await user.click(
      within(rows[3]).getByRole("button", { name: /^Ficha$/i }),
    );
    const legacyDialog = screen.getByRole("dialog");
    expect(legacyDialog).toHaveTextContent("SW-LEGACY-9");
    expect(
      within(legacyDialog).queryByRole("link", {
        name: /Ver techo en Google Maps/i,
      }),
    ).toBeNull();
    expect(legacyDialog).toHaveTextContent(/sin coordenadas/i);

    // Cierre por clic en backdrop
    const backdrop = container.querySelector(".pnl-drawer-backdrop");
    expect(backdrop).not.toBeNull();
    await user.click(backdrop!);
    expect(screen.queryByRole("dialog")).toBeNull();

    // 3) Reabrir y cerrar por botón cerrar
    await user.click(
      within(rows[0]).getByRole("button", { name: /^Ficha$/i }),
    );
    const reopenedDialog = screen.getByRole("dialog");
    await user.click(
      within(reopenedDialog).getByRole("button", {
        name: /Cerrar detalle/i,
      }),
    );
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("separa Ficha (con WhatsApp natural y acceso directo) de Bitácora expandida desde la tabla, conserva texto ante error y filtra eventos (RF-21, CL-10)", async () => {
    const quotes = buildSampleQuotes();
    const { user } = await openLeadsView(quotes);

    const rows = screen.getAllByRole("row").slice(1);

    // 1) Ficha muestra WhatsApp natural (sin N° de venta ni mención a Admin) y NO renderiza notas inline
    await user.click(
      within(rows[0]).getByRole("button", { name: /^Ficha$/i }),
    );
    const drawerDialog = screen.getByRole("dialog");
    const waLink = within(drawerDialog).getByRole("link", {
      name: /Contactar por WhatsApp/i,
    });
    const decodedWa = decodeURIComponent(waLink.getAttribute("href") ?? "");
    expect(decodedWa).toContain("https://wa.me/56911112222?text=");
    expect(decodedWa).toContain("Camila Rojas, especialista en proyectos residenciales de Panelios");
    expect(decodedWa).toContain("con 10 paneles solares en Las Condes");
    expect(decodedWa).not.toContain("PNL-2001");
    expect(
      within(drawerDialog).queryByLabelText(/Notas internas del equipo/i),
    ).toBeNull();

    // Saltar desde Ficha a Bitácora abre el modal expandido encima
    await user.click(
      within(drawerDialog).getByRole("button", { name: /Abrir bit[áa]cora/i }),
    );
    const expandedFromDrawer = screen.getByRole("dialog", {
      name: /Bit[áa]cora y cambios/i,
    });
    expect(expandedFromDrawer).toHaveTextContent("Llamar después de las 18:00.");
    // Escape cierra solo el modal expandido y mantiene la Ficha abierta
    await user.keyboard("{Escape}");
    expect(
      screen.queryByRole("dialog", { name: /Bit[áa]cora y cambios/i }),
    ).toBeNull();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    // Cerrar Ficha
    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();

    // 2) Botón "Bitácora" en la tabla abre directamente el modal expandido
    await user.click(
      within(rows[0]).getByRole("button", { name: /Bit[áa]cora/i }),
    );
    const modal = screen.getByRole("dialog", {
      name: /Bit[áa]cora y cambios/i,
    });
    // Rol Admin comercial NO ve botón de eliminar nota
    expect(
      within(modal).queryByRole("button", { name: /Eliminar nota/i }),
    ).toBeNull();

    const textarea = within(modal).getByLabelText(/Notas internas del equipo/i);
    expect(textarea).toHaveValue("");

    // Error de red al agregar -> muestra alert y NO pierde el texto escrito
    vi.mocked(globalThis.fetch).mockRejectedValueOnce(new Error("Network down"));
    fireEvent.change(textarea, {
      target: { value: "Cliente confirma visita el jueves a las 10:00." },
    });
    await user.click(
      within(modal).getByRole("button", { name: /Agregar nota/i }),
    );

    const errorAlert = await within(modal).findByRole("alert");
    expect(errorAlert).toHaveTextContent(/nota interna|conexi[oó]n/i);
    expect(textarea).toHaveValue(
      "Cliente confirma visita el jueves a las 10:00.",
    );

    // Reintento exitoso -> persiste vía PATCH { addNote } y aparece en la bitácora
    const updatedWithNote: NormalizedQuote = {
      ...quotes[0],
      notes: "Cliente confirma visita el jueves a las 10:00.",
      noteEntries: [
        {
          id: "note-new-1",
          text: "Cliente confirma visita el jueves a las 10:00.",
          createdAt: "2026-12-08T16:00:00.000Z",
          authorId: COMMERCIAL_ADMIN_USER.id,
          authorName: COMMERCIAL_ADMIN_USER.name,
          authorRole: COMMERCIAL_ADMIN_USER.role,
        },
        ...(quotes[0].noteEntries ?? []),
      ],
    };
    vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: true, quote: updatedWithNote }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await user.click(
      within(modal).getByRole("button", { name: /Agregar nota/i }),
    );

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenLastCalledWith(
        "/api/admin/cotizaciones/PNL-2001",
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({
            addNote: "Cliente confirma visita el jueves a las 10:00.",
          }),
        }),
      );
    });

    expect(await within(modal).findByRole("status")).toHaveTextContent(
      /Nota agregada a la bit[áa]cora/i,
    );
    expect(textarea).toHaveValue("");
    expect(modal).toHaveTextContent(
      "Cliente confirma visita el jueves a las 10:00.",
    );

    // Filtrar "Solo cambios"
    await user.click(
      within(modal).getByRole("tab", { name: /Solo cambios/i }),
    );
    expect(modal).toHaveTextContent(
      /Cotizaci[oó]n recibida desde el sitio web/i,
    );
  });

  it("revierte el cambio de estado desde la Ficha ante error y redirige a /ingresar ante 401 al agregar nota en Bitácora (RF-20, RF-21, CL-10)", async () => {
    const { user } = await openLeadsView();

    const rows = screen.getAllByRole("row").slice(1);
    await user.click(
      within(rows[0]).getByRole("button", { name: /^Ficha$/i }),
    );

    const dialog = screen.getByRole("dialog");
    const drawerStatusSelect = within(dialog).getByLabelText(
      /^Estado comercial$/i,
    );
    expect(drawerStatusSelect).toHaveValue("Nuevo");

    // 1) Error 500 al cambiar estado desde Ficha -> alerta y reversión
    vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: false, error: "Fallo de servidor" }), {
        status: 500,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await user.selectOptions(drawerStatusSelect, "Cerrado");

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      /Fallo de servidor/i,
    );
    expect(drawerStatusSelect).toHaveValue("Nuevo");

    // 2) Abrir bitácora y recibir 401 al agregar nota -> redirige a /ingresar
    await user.click(
      within(dialog).getByRole("button", { name: /Abrir bit[áa]cora/i }),
    );
    const modal = screen.getByRole("dialog", {
      name: /Bit[áa]cora y cambios/i,
    });
    const textarea = within(modal).getByLabelText(/Notas internas del equipo/i);
    fireEvent.change(textarea, {
      target: { value: "Seguimiento urgente de techo" },
    });
    vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      new Response(JSON.stringify({ ok: false, error: "No autorizado" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      }),
    );

    await user.click(
      within(modal).getByRole("button", { name: /Agregar nota/i }),
    );

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/ingresar");
      expect(mockRefresh).toHaveBeenCalledTimes(1);
    });
  });

  it("muestra estado vacío informativo cuando existen 0 cotizaciones reales (CL-3)", async () => {
    await openLeadsView([]);

    expect(
      screen.getByText(/A[uú]n no hay cotizaciones registradas/i),
    ).toBeInTheDocument();
    expect(screen.queryByRole("table")).toBeNull();
  });

  it("sincroniza filtros activos con el botón 'Exportar CSV' y muestra aviso determinista cuando hay 0 filas (RF-22, CL-3)", async () => {
    const { user } = await openLeadsView();

    // 1) Aplicar filtro que deja 1 cotización (Híbrido + Contactado -> Sofía Pérez)
    await user.selectOptions(screen.getByLabelText(/^Soluci[oó]n$/i), "Híbrido");
    await user.selectOptions(
      screen.getByLabelText(/^Estado comercial$/i),
      "Contactado",
    );

    vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      new Response("\uFEFFFolio,Fecha\r\nPNL-2002,2026-12-06\r\n", {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition":
            'attachment; filename="panelios-cotizaciones-2026-12-08.csv"',
        },
      }),
    );

    await user.click(screen.getByRole("button", { name: /Exportar CSV/i }));

    await waitFor(() => {
      expect(globalThis.fetch).toHaveBeenCalledWith(
        "/api/admin/cotizaciones/export?system=H%C3%ADbrido&status=Contactado",
        { method: "GET" },
      );
    });

    expect(await screen.findByRole("status")).toHaveTextContent(
      /Se exportaron 1 cotizaci[oó]n en CSV/i,
    );

    // 2) Aplicar búsqueda que deja 0 filas -> aviso determinista sin llamar a fetch
    vi.mocked(globalThis.fetch).mockClear();
    fireEvent.change(
      screen.getByRole("searchbox", { name: /Buscar cotizaciones/i }),
      { target: { value: "NO-EXISTE-999" } },
    );

    await user.click(screen.getByRole("button", { name: /Exportar CSV/i }));

    expect(
      await screen.findByText(
        "No hay cotizaciones para exportar con los filtros actuales",
      ),
    ).toBeInTheDocument();
    expect(globalThis.fetch).not.toHaveBeenCalled();
  });

  it("cumple estrictamente la paleta Platino & Aqua Volt sin colores retirados ni text-transform uppercase (RNF-1, RNF-3, RNF-4)", () => {
    const files = [
      "src/components/AdminLeadsView.tsx",
      "src/components/AdminLeadDrawer.tsx",
      "src/components/AdminLeadTimeline.tsx",
      "src/components/AdminPanelApp.tsx",
      "src/components/admin-panel.css",
    ];

    for (const relPath of files) {
      const content = fs.readFileSync(
        path.resolve(process.cwd(), relPath),
        "utf-8",
      );
      expect(findRetiredPaletteMatches(content), relPath).toEqual([]);
      expect(content, relPath).not.toMatch(/text-transform:\s*uppercase/i);
    }

    const css = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/admin-panel.css"),
      "utf-8",
    );
    expect(css).toMatch(/overflow-x:\s*auto/);
    expect(css).toMatch(/pnl-drawer/);
  });
});
