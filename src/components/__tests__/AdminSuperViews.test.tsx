import fs from "node:fs";
import path from "node:path";
import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminAccountsView } from "@/components/AdminAccountsView";
import { AdminPanelApp } from "@/components/AdminPanelApp";
import { AdminPlatformView } from "@/components/AdminPlatformView";
import { AdminPricingView } from "@/components/AdminPricingView";
import { createDefaultPlatformConfig } from "@/lib/admin-config-logic";
import type {
  AuditEntry,
  PlatformConfig,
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

const OWNER_SUPER_ADMIN: PublicAdminAccount = {
  id: "acc-owner",
  name: "Super Admin Panelios",
  email: "superadmin@panelios.cl",
  role: "Super Admin",
  status: "Activo",
  isOwner: true,
  createdAt: "2026-11-01T10:00:00.000Z",
  lastLoginAt: "2026-12-08T10:00:00.000Z",
};

const SECOND_SUPER_ADMIN: PublicAdminAccount = {
  id: "acc-super-2",
  name: "Rodrigo Díaz",
  email: "rodrigo@panelios.cl",
  role: "Super Admin",
  status: "Activo",
  isOwner: false,
  createdAt: "2026-11-05T10:00:00.000Z",
  lastLoginAt: "2026-12-08T08:00:00.000Z",
};

const COMMERCIAL_ADMIN: PublicAdminAccount = {
  id: "acc-admin-1",
  name: "Camila Rojas",
  email: "camila@panelios.cl",
  role: "Admin",
  status: "Activo",
  isOwner: false,
  createdAt: "2026-11-10T10:00:00.000Z",
  lastLoginAt: "2026-12-08T09:00:00.000Z",
};

const SUSPENDED_ADMIN: PublicAdminAccount = {
  id: "acc-admin-2",
  name: "Matías Fuentes",
  email: "matias@panelios.cl",
  role: "Admin",
  status: "Suspendido",
  isOwner: false,
  createdAt: "2026-11-12T10:00:00.000Z",
  lastLoginAt: null,
};

const SAMPLE_AUDIT: AuditEntry[] = [
  {
    id: "aud-old",
    timestamp: "2026-12-07T09:00:00.000Z",
    actorId: COMMERCIAL_ADMIN.id,
    actorName: COMMERCIAL_ADMIN.name,
    actorRole: "Admin",
    action: "Exportó cotizaciones a CSV",
  },
  {
    id: "aud-new",
    timestamp: "2026-12-08T14:30:00.000Z",
    actorId: OWNER_SUPER_ADMIN.id,
    actorName: OWNER_SUPER_ADMIN.name,
    actorRole: "Super Admin",
    action: "Inició sesión en el panel",
  },
];

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

async function openSuperView(
  viewLabel: RegExp,
  options?: {
    user?: PublicAdminAccount;
    accounts?: PublicAdminAccount[];
    config?: PlatformConfig;
    audit?: AuditEntry[];
  },
) {
  const user = userEvent.setup();
  const rendered = render(
    <AdminPanelApp
      user={options?.user ?? OWNER_SUPER_ADMIN}
      initialQuotes={[]}
      initialConfig={options?.config ?? createDefaultPlatformConfig()}
      initialAccounts={
        options?.accounts ?? [
          OWNER_SUPER_ADMIN,
          SECOND_SUPER_ADMIN,
          COMMERCIAL_ADMIN,
          SUSPENDED_ADMIN,
        ]
      }
      initialAudit={options?.audit ?? SAMPLE_AUDIT}
    />,
  );

  const nav = screen.getByRole("navigation", { name: /Navegaci[oó]n del panel/i });
  await user.click(within(nav).getByRole("button", { name: viewLabel }));

  return { user, ...rendered };
}

describe("AdminSuperViews — Vistas exclusivas de Super Admin (Spec 009 T9)", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  // =========================================================================
  // Vista 3 — Administradores y roles (RF-23, RF-24, RF-25, CL-5, CL-10)
  // =========================================================================
  describe("Vista 3 — Administradores y roles (AdminAccountsView)", () => {
    it("permite crear cuentas Admin o Super Admin (nunca Solo Lectura), alternar visibilidad de contraseña y valida contraseña >= 8 sin perder campos (RF-23, CL-5)", async () => {
      const { user } = await openSuperView(/Administradores y roles/i);

      const roleSelect = screen.getByLabelText(/^Rol$/i);
      const roleOptions = within(roleSelect)
        .getAllByRole("option")
        .map((opt) => opt.textContent?.trim());
      expect(roleOptions).toEqual(["Admin", "Super Admin"]);
      expect(roleOptions.join(" ")).not.toMatch(/Solo Lectura/i);

      const nameInput = screen.getByLabelText(/Nombre completo/i);
      const emailInput = screen.getByLabelText(/Correo corporativo/i);
      const passwordInput = screen.getByLabelText(/Contrase[ñn]a inicial/i);
      const togglePasswordBtn = screen.getByRole("button", {
        name: /Mostrar contrase[ñn]a/i,
      });

      expect(passwordInput).toHaveAttribute("type", "password");
      await user.click(togglePasswordBtn);
      expect(passwordInput).toHaveAttribute("type", "text");
      expect(
        screen.getByRole("button", { name: /Ocultar contrase[ñn]a/i }),
      ).toHaveAttribute("aria-pressed", "true");

      // Validación contraseña < 8 caracteres: bloquea envío y conserva campos
      fireEvent.change(nameInput, { target: { value: "Valentina Soto" } });
      fireEvent.change(emailInput, {
        target: { value: "valentina@panelios.cl" },
      });
      fireEvent.change(passwordInput, { target: { value: "1234567" } });
      await user.selectOptions(roleSelect, "Super Admin");
      await user.click(screen.getByRole("button", { name: /Crear cuenta/i }));

      const alert = await screen.findByRole("alert");
      expect(alert).toHaveTextContent(/al menos 8 caracteres/i);
      expect(globalThis.fetch).not.toHaveBeenCalled();
      expect(nameInput).toHaveValue("Valentina Soto");
      expect(emailInput).toHaveValue("valentina@panelios.cl");
      expect(passwordInput).toHaveValue("1234567");
      expect(roleSelect).toHaveValue("Super Admin");

      // Contraseña válida >= 8 -> POST /api/admin/accounts + refresco auditoría
      const createdAccount: PublicAdminAccount = {
        id: "acc-new-1",
        name: "Valentina Soto",
        email: "valentina@panelios.cl",
        role: "Super Admin",
        status: "Activo",
        isOwner: false,
        createdAt: "2026-12-08T15:00:00.000Z",
        lastLoginAt: null,
      };
      const refreshedAudit: AuditEntry[] = [
        {
          id: "aud-create-1",
          timestamp: "2026-12-08T15:00:00.000Z",
          actorId: OWNER_SUPER_ADMIN.id,
          actorName: OWNER_SUPER_ADMIN.name,
          actorRole: "Super Admin",
          action: "Creó cuenta Super Admin para valentina@panelios.cl",
        },
        ...SAMPLE_AUDIT,
      ];

      vi.mocked(globalThis.fetch)
        .mockResolvedValueOnce(
          jsonResponse({ ok: true, account: createdAccount }, 201),
        )
        .mockResolvedValueOnce(
          jsonResponse({ total: refreshedAudit.length, entries: refreshedAudit }),
        );

      fireEvent.change(passwordInput, { target: { value: "12345678" } });
      await user.click(screen.getByRole("button", { name: /Crear cuenta/i }));

      await waitFor(() => {
        expect(globalThis.fetch).toHaveBeenCalledWith(
          "/api/admin/accounts",
          expect.objectContaining({
            method: "POST",
            body: JSON.stringify({
              name: "Valentina Soto",
              email: "valentina@panelios.cl",
              password: "12345678",
              role: "Super Admin",
            }),
          }),
        );
      });

      expect(await screen.findByText("Valentina Soto")).toBeInTheDocument();
      expect(screen.getByText("valentina@panelios.cl")).toBeInTheDocument();
      expect(nameInput).toHaveValue("");
      expect(emailInput).toHaveValue("");
      expect(passwordInput).toHaveValue("");

      // Contador del sidebar actualizado a 5
      const nav = screen.getByRole("navigation", {
        name: /Navegaci[oó]n del panel/i,
      });
      expect(
        within(nav).getByRole("button", { name: /Administradores y roles/i }),
      ).toHaveTextContent("5");
    });

    it("rechaza correo duplicado tanto localmente como ante 409 del servidor preservando los campos del formulario (CL-5, CL-10)", async () => {
      const { user } = await openSuperView(/Administradores y roles/i);

      const nameInput = screen.getByLabelText(/Nombre completo/i);
      const emailInput = screen.getByLabelText(/Correo corporativo/i);
      const passwordInput = screen.getByLabelText(/Contrase[ñn]a inicial/i);

      // 1) Duplicado local (insensible a mayúsculas/espacios)
      fireEvent.change(nameInput, { target: { value: "Otra Camila" } });
      fireEvent.change(emailInput, {
        target: { value: "  CAMILA@panelios.cl " },
      });
      fireEvent.change(passwordInput, { target: { value: "ClaveSegura123" } });
      await user.click(screen.getByRole("button", { name: /Crear cuenta/i }));

      expect(await screen.findByRole("alert")).toHaveTextContent(
        /Ya existe una cuenta registrada con este correo/i,
      );
      expect(globalThis.fetch).not.toHaveBeenCalled();
      expect(nameInput).toHaveValue("Otra Camila");
      expect(passwordInput).toHaveValue("ClaveSegura123");

      // 2) Error 409 desde el servidor (por ejemplo concurrencia)
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        jsonResponse(
          {
            ok: false,
            error: "Ya existe una cuenta registrada con este correo.",
            errors: {
              email: "Ya existe una cuenta registrada con este correo.",
            },
          },
          409,
        ),
      );

      fireEvent.change(emailInput, {
        target: { value: "nueva-concurrente@panelios.cl" },
      });
      await user.click(screen.getByRole("button", { name: /Crear cuenta/i }));

      expect(await screen.findByRole("alert")).toHaveTextContent(
        /Ya existe una cuenta registrada con este correo/i,
      );
      expect(nameInput).toHaveValue("Otra Camila");
      expect(emailInput).toHaveValue("nueva-concurrente@panelios.cl");
      expect(passwordInput).toHaveValue("ClaveSegura123");
    });

    it("protege la cuenta titular, la cuenta propia y el último Super Admin activo con 'Cuenta protegida' (RF-25)", () => {
      // Escenario 1: Titular viendo lista con otro Super Admin y un Admin
      const { unmount } = render(
        <AdminAccountsView
          currentUserId={SECOND_SUPER_ADMIN.id}
          accounts={[OWNER_SUPER_ADMIN, SECOND_SUPER_ADMIN, COMMERCIAL_ADMIN]}
          onCreateAccount={vi.fn().mockResolvedValue({ ok: true })}
          onUpdateAccountStatus={vi.fn().mockResolvedValue({ ok: true })}
          onRevokeAccount={vi.fn().mockResolvedValue({ ok: true })}
        />,
      );

      const table = screen.getByRole("table", {
        name: /Cuentas administradoras/i,
      });
      const rows = within(table).getAllByRole("row").slice(1);
      expect(rows).toHaveLength(3);

      // Fila 0: Titular -> Cuenta protegida, sin Suspender ni Revocar
      expect(rows[0]).toHaveTextContent("Super Admin Panelios");
      expect(rows[0]).toHaveTextContent("Cuenta protegida");
      expect(
        within(rows[0]).queryByRole("button", { name: /Suspender|Revocar/i }),
      ).toBeNull();

      // Fila 1: Cuenta propia (SECOND_SUPER_ADMIN) -> Cuenta protegida
      expect(rows[1]).toHaveTextContent("Rodrigo Díaz");
      expect(rows[1]).toHaveTextContent("Cuenta protegida");
      expect(
        within(rows[1]).queryByRole("button", { name: /Suspender|Revocar/i }),
      ).toBeNull();

      // Fila 2: Admin normal -> tiene Suspender y Revocar
      expect(rows[2]).toHaveTextContent("Camila Rojas");
      expect(
        within(rows[2]).getByRole("button", { name: /Suspender/i }),
      ).toBeInTheDocument();
      expect(
        within(rows[2]).getByRole("button", { name: /Revocar/i }),
      ).toBeInTheDocument();

      unmount();

      // Escenario 2: Último Super Admin activo (no titular, distinto del actor) -> Cuenta protegida
      const loneSuperAdmin: PublicAdminAccount = {
        ...SECOND_SUPER_ADMIN,
        isOwner: false,
      };
      render(
        <AdminAccountsView
          currentUserId="acc-other-actor"
          accounts={[loneSuperAdmin, COMMERCIAL_ADMIN]}
          onCreateAccount={vi.fn().mockResolvedValue({ ok: true })}
          onUpdateAccountStatus={vi.fn().mockResolvedValue({ ok: true })}
          onRevokeAccount={vi.fn().mockResolvedValue({ ok: true })}
        />,
      );

      const loneRows = within(
        screen.getByRole("table", { name: /Cuentas administradoras/i }),
      )
        .getAllByRole("row")
        .slice(1);
      expect(loneRows[0]).toHaveTextContent("Cuenta protegida");
      expect(
        within(loneRows[0]).queryByRole("button", {
          name: /Suspender|Revocar/i,
        }),
      ).toBeNull();
    });

    it("permite suspender/reactivar y revocar con diálogo de confirmación accesible (sin window.confirm) y refresca auditoría (RF-24, RNF-3)", async () => {
      const confirmSpy = vi.spyOn(window, "confirm");
      const { user } = await openSuperView(/Administradores y roles/i);

      const table = screen.getByRole("table", {
        name: /Cuentas administradoras/i,
      });

      // 1) Suspender a Camila Rojas
      vi.mocked(globalThis.fetch)
        .mockResolvedValueOnce(
          jsonResponse({
            ok: true,
            account: { ...COMMERCIAL_ADMIN, status: "Suspendido" },
          }),
        )
        .mockResolvedValueOnce(
          jsonResponse({ total: SAMPLE_AUDIT.length, entries: SAMPLE_AUDIT }),
        );

      const camilaRow = within(table)
        .getAllByRole("row")
        .find((row) => row.textContent?.includes("camila@panelios.cl"))!;

      await user.click(
        within(camilaRow).getByRole("button", { name: /Suspender/i }),
      );

      await waitFor(() => {
        expect(globalThis.fetch).toHaveBeenCalledWith(
          `/api/admin/accounts/${COMMERCIAL_ADMIN.id}`,
          expect.objectContaining({
            method: "PATCH",
            body: JSON.stringify({ status: "Suspendido" }),
          }),
        );
      });

      expect(camilaRow).toHaveTextContent("Suspendido");
      expect(
        within(camilaRow).getByRole("button", { name: /Reactivar/i }),
      ).toBeInTheDocument();

      // 2) Reactivar a Matías Fuentes
      vi.mocked(globalThis.fetch)
        .mockResolvedValueOnce(
          jsonResponse({
            ok: true,
            account: { ...SUSPENDED_ADMIN, status: "Activo" },
          }),
        )
        .mockResolvedValueOnce(
          jsonResponse({ total: SAMPLE_AUDIT.length, entries: SAMPLE_AUDIT }),
        );

      const matiasRow = within(table)
        .getAllByRole("row")
        .find((row) => row.textContent?.includes("matias@panelios.cl"))!;

      await user.click(
        within(matiasRow).getByRole("button", { name: /Reactivar/i }),
      );

      await waitFor(() => {
        expect(globalThis.fetch).toHaveBeenCalledWith(
          `/api/admin/accounts/${SUSPENDED_ADMIN.id}`,
          expect.objectContaining({
            method: "PATCH",
            body: JSON.stringify({ status: "Activo" }),
          }),
        );
      });
      expect(matiasRow).toHaveTextContent("Activo");

      // 3) Revocar con diálogo accesible: Escape cancela sin llamar DELETE
      await user.click(
        within(matiasRow).getByRole("button", { name: /Revocar/i }),
      );
      expect(confirmSpy).not.toHaveBeenCalled();

      const confirmDialog = screen.getByRole("dialog");
      expect(confirmDialog).toHaveAttribute("aria-modal", "true");
      expect(confirmDialog).toHaveTextContent("Matías Fuentes");
      expect(confirmDialog).toHaveTextContent("matias@panelios.cl");

      await user.keyboard("{Escape}");
      expect(screen.queryByRole("dialog")).toBeNull();

      // Reabrir y confirmar revocación -> DELETE /api/admin/accounts/:id
      vi.mocked(globalThis.fetch)
        .mockResolvedValueOnce(
          jsonResponse({ ok: true, revoked: SUSPENDED_ADMIN }),
        )
        .mockResolvedValueOnce(
          jsonResponse({ total: SAMPLE_AUDIT.length, entries: SAMPLE_AUDIT }),
        );

      await user.click(
        within(matiasRow).getByRole("button", { name: /Revocar/i }),
      );
      const reopenedDialog = screen.getByRole("dialog");
      await user.click(
        within(reopenedDialog).getByRole("button", {
          name: /Confirmar revocaci[oó]n/i,
        }),
      );

      await waitFor(() => {
        expect(globalThis.fetch).toHaveBeenCalledWith(
          `/api/admin/accounts/${SUSPENDED_ADMIN.id}`,
          expect.objectContaining({ method: "DELETE" }),
        );
      });

      expect(screen.queryByText("matias@panelios.cl")).toBeNull();
      confirmSpy.mockRestore();
    });

    it("redirige a /ingresar ante 401 al crear una cuenta", async () => {
      const { user } = await openSuperView(/Administradores y roles/i);

      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        jsonResponse({ ok: false, error: "No autorizado" }, 401),
      );

      fireEvent.change(screen.getByLabelText(/Nombre completo/i), {
        target: { value: "Diego Morales" },
      });
      fireEvent.change(screen.getByLabelText(/Correo corporativo/i), {
        target: { value: "diego@panelios.cl" },
      });
      fireEvent.change(screen.getByLabelText(/Contrase[ñn]a inicial/i), {
        target: { value: "PasswordSegura123" },
      });
      await user.click(screen.getByRole("button", { name: /Crear cuenta/i }));

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith("/ingresar");
        expect(mockRefresh).toHaveBeenCalledTimes(1);
      });
    });
  });

  // =========================================================================
  // Vista 4 — Precios y tarifas (RF-26, RF-27, CL-5, CL-10)
  // =========================================================================
  describe("Vista 4 — Precios y tarifas (AdminPricingView)", () => {
    it("muestra los parámetros comerciales por panel, kWh/kWp·mes, las 4 distribuidoras Nov 2026 y la nota de herencia de 'Sin conexión' (RF-26)", async () => {
      await openSuperView(/Precios y tarifas/i);

      expect(screen.getByLabelText(/On-Grid \(CLP \/ panel\)/i)).toHaveValue(
        "850000",
      );
      expect(
        screen.getByLabelText(/H[ií]brido \/ Off-Grid \(CLP \/ panel\)/i),
      ).toHaveValue("920000");
      expect(
        screen.getByLabelText(/Precio bater[ií]a 6 kWp \(CLP\)/i),
      ).toHaveValue("1300000");
      expect(
        screen.getByLabelText(/Generaci[oó]n mensual por kWp/i),
      ).toHaveValue("130");
      expect(screen.getByTestId("pricing-live-preview")).toHaveTextContent(
        /Ejemplo en vivo/i,
      );

      // Tabla de 4 distribuidoras Nov 2026
      expect(
        screen.getByLabelText(/Compra BT1.*Enel Distribuci[oó]n/i),
      ).toHaveValue("246.51");
      expect(
        screen.getByLabelText(/Inyecci[oó]n Net Billing.*Enel Distribuci[oó]n/i),
      ).toHaveValue("110.46");
      expect(screen.getByLabelText(/Compra BT1.*CGE/i)).toHaveValue("248.38");
      expect(
        screen.getByLabelText(/Inyecci[oó]n Net Billing.*CGE/i),
      ).toHaveValue("107.24");
      expect(screen.getByLabelText(/Compra BT1.*EEPA/i)).toHaveValue("273.44");
      expect(
        screen.getByLabelText(/Inyecci[oó]n Net Billing.*EEPA/i),
      ).toHaveValue("100.05");
      expect(screen.getByLabelText(/Compra BT1.*Luz Andes/i)).toHaveValue(
        "240.62",
      );
      expect(
        screen.getByLabelText(/Inyecci[oó]n Net Billing.*Luz Andes/i),
      ).toHaveValue("110.46");

      // Nota informativa de "Sin conexión"
      const pricingNote = screen.getByText(/La referencia interna/i);
      expect(pricingNote).toHaveTextContent(/Sin conexi[oó]n/i);
      expect(pricingNote).toHaveTextContent(
        /hereda autom[aá]ticamente la tarifa de compra BT1 vigente de Enel Distribuci[oó]n/i,
      );
      expect(pricingNote).toHaveTextContent(/inyecci[oó]n igual a 0 \$?\/kWh/i);
    });

    it("valida valores inválidos, preserva campos editados ante error de servidor y permite guardar y restaurar valores por defecto (RF-27, CL-5, CL-10)", async () => {
      const { user } = await openSuperView(/Precios y tarifas/i);

      const onGridInput = screen.getByLabelText(/On-Grid \(CLP \/ panel\)/i);
      const enelInjectInput = screen.getByLabelText(
        /Inyecci[oó]n Net Billing.*Enel Distribuci[oó]n/i,
      );

      // 1) Valor 0 en parámetro comercial -> rechazado localmente sin llamar PUT, conservando el valor
      fireEvent.change(onGridInput, { target: { value: "0" } });
      await user.click(
        screen.getByRole("button", { name: /Guardar precios y tarifas/i }),
      );

      expect(await screen.findByRole("alert")).toHaveTextContent(
        /mayor que 0/i,
      );
      expect(globalThis.fetch).not.toHaveBeenCalled();
      expect(onGridInput).toHaveValue("0");

      // 2) Valor válido (incluyendo inyección = 0 permitida), pero falla servidor 500 -> preserva edición
      fireEvent.change(onGridInput, { target: { value: "910000" } });
      fireEvent.change(enelInjectInput, { target: { value: "0" } });

      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        jsonResponse(
          { ok: false, error: "Error temporal al escribir configuración." },
          500,
        ),
      );

      await user.click(
        screen.getByRole("button", { name: /Guardar precios y tarifas/i }),
      );

      expect(await screen.findByRole("alert")).toHaveTextContent(
        /Error temporal al escribir configuraci[oó]n/i,
      );
      expect(onGridInput).toHaveValue("910000");
      expect(enelInjectInput).toHaveValue("0");

      // 3) Reintento exitoso -> PUT /api/admin/platform-config + refresco auditoría
      const savedConfig = createDefaultPlatformConfig();
      savedConfig.pricing.onGridPricePerKwp = 910000;
      savedConfig.tariffs.Enel.injectRate = 0;

      vi.mocked(globalThis.fetch)
        .mockResolvedValueOnce(jsonResponse({ ok: true, config: savedConfig }))
        .mockResolvedValueOnce(
          jsonResponse({ total: SAMPLE_AUDIT.length, entries: SAMPLE_AUDIT }),
        );

      await user.click(
        screen.getByRole("button", { name: /Guardar precios y tarifas/i }),
      );

      await waitFor(() => {
        expect(globalThis.fetch).toHaveBeenCalledWith(
          "/api/admin/platform-config",
          expect.objectContaining({
            method: "PUT",
          }),
        );
      });

      const putCall = vi
        .mocked(globalThis.fetch)
        .mock.calls.find(
          ([url, init]) =>
            url === "/api/admin/platform-config" &&
            init?.method === "PUT" &&
            String(init.body).includes("910000"),
        );
      expect(putCall).toBeDefined();
      const parsedBody = JSON.parse(String(putCall![1]!.body)) as {
        pricing: PlatformConfig["pricing"];
        tariffs: PlatformConfig["tariffs"];
      };
      expect(parsedBody.pricing.onGridPricePerKwp).toBe(910000);
      expect(parsedBody.tariffs.Enel.injectRate).toBe(0);

      expect(await screen.findByRole("status")).toHaveTextContent(
        /guardados/i,
      );

      // 4) Restaurar valores por defecto -> PUT { action: "restore-defaults" }
      const defaultConfig = createDefaultPlatformConfig();
      vi.mocked(globalThis.fetch)
        .mockResolvedValueOnce(
          jsonResponse({ ok: true, config: defaultConfig }),
        )
        .mockResolvedValueOnce(
          jsonResponse({ total: SAMPLE_AUDIT.length, entries: SAMPLE_AUDIT }),
        );

      await user.click(
        screen.getByRole("button", {
          name: /Restaurar valores por defecto/i,
        }),
      );

      await waitFor(() => {
        expect(globalThis.fetch).toHaveBeenCalledWith(
          "/api/admin/platform-config",
          expect.objectContaining({
            method: "PUT",
            body: JSON.stringify({ action: "restore-defaults" }),
          }),
        );
      });

      expect(onGridInput).toHaveValue("850000");
      expect(enelInjectInput).toHaveValue("110.46");
    });

    it("redirige a /ingresar ante 401 al guardar precios", async () => {
      const { user } = await openSuperView(/Precios y tarifas/i);

      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        jsonResponse({ ok: false, error: "No autorizado" }, 401),
      );

      await user.click(
        screen.getByRole("button", { name: /Guardar precios y tarifas/i }),
      );

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith("/ingresar");
        expect(mockRefresh).toHaveBeenCalledTimes(1);
      });
    });
  });

  // =========================================================================
  // Vista 5 — Auditoría y plataforma (RF-29, RF-30, RF-31, CL-10)
  // =========================================================================
  describe("Vista 5 — Auditoría y plataforma (AdminPlatformView)", () => {
    it("renderiza los 3 interruptores role='switch', emite panelios:platform-config-updated al guardar y revierte ante fallo (RF-29, CL-10)", async () => {
      const eventSpy = vi.fn();
      window.addEventListener("panelios:platform-config-updated", eventSpy);

      const { user } = await openSuperView(/Auditor[ií]a y plataforma/i);

      const cotizadorSwitch = screen.getByRole("switch", {
        name: /Cotizador p[uú]blico activo/i,
      });
      const pricesSwitch = screen.getByRole("switch", {
        name: /Mostrar precios estimados al cliente/i,
      });
      const maintenanceSwitch = screen.getByRole("switch", {
        name: /Modo mantenci[oó]n/i,
      });

      expect(cotizadorSwitch).toHaveAttribute("aria-checked", "true");
      expect(pricesSwitch).toHaveAttribute("aria-checked", "true");
      expect(maintenanceSwitch).toHaveAttribute("aria-checked", "false");

      // 1) Activar Modo mantención con éxito -> PUT + evento custom + refresco auditoría
      const updatedConfig = createDefaultPlatformConfig();
      updatedConfig.switches.maintenanceMode = true;
      const updatedAudit: AuditEntry[] = [
        {
          id: "aud-maint",
          timestamp: "2026-12-08T16:00:00.000Z",
          actorId: OWNER_SUPER_ADMIN.id,
          actorName: OWNER_SUPER_ADMIN.name,
          actorRole: "Super Admin",
          action: 'Activó "Modo mantención"',
        },
        ...SAMPLE_AUDIT,
      ];

      vi.mocked(globalThis.fetch)
        .mockResolvedValueOnce(
          jsonResponse({ ok: true, config: updatedConfig }),
        )
        .mockResolvedValueOnce(
          jsonResponse({ total: updatedAudit.length, entries: updatedAudit }),
        );

      await user.click(maintenanceSwitch);

      await waitFor(() => {
        expect(globalThis.fetch).toHaveBeenCalledWith(
          "/api/admin/platform-config",
          expect.objectContaining({
            method: "PUT",
            body: JSON.stringify({ switches: { maintenanceMode: true } }),
          }),
        );
      });

      expect(maintenanceSwitch).toHaveAttribute("aria-checked", "true");
      expect(eventSpy).toHaveBeenCalledTimes(1);
      const customEvent = eventSpy.mock.calls[0][0] as CustomEvent<{
        maintenanceMode: boolean;
      }>;
      expect(customEvent.detail.maintenanceMode).toBe(true);

      // Auditoría actualizada en pantalla con el nuevo evento primero
      const auditTable = screen.getByRole("table", {
        name: /Registro de auditor[ií]a/i,
      });
      const firstRow = within(auditTable).getAllByRole("row")[1];
      expect(firstRow).toHaveTextContent('Activó "Modo mantención"');

      // 2) Fallo del servidor al desactivar "Cotizador público activo" -> reversión optimista + alert
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        jsonResponse(
          { ok: false, error: "No fue posible guardar el interruptor." },
          500,
        ),
      );

      await user.click(cotizadorSwitch);

      expect(await screen.findByRole("alert")).toHaveTextContent(
        /No fue posible guardar el interruptor/i,
      );
      expect(cotizadorSwitch).toHaveAttribute("aria-checked", "true");

      window.removeEventListener("panelios:platform-config-updated", eventSpy);
    });

    it("descarga el respaldo JSON vía GET /api/admin/backup, muestra la auditoría en orden cronológico inverso y redirige en 401 (RF-30, RF-31)", async () => {
      const createObjectURLSpy = vi
        .spyOn(window.URL, "createObjectURL")
        .mockReturnValue("blob:panelios-backup");
      const revokeObjectURLSpy = vi
        .spyOn(window.URL, "revokeObjectURL")
        .mockImplementation(() => {});
      const anchorClickSpy = vi
        .spyOn(HTMLAnchorElement.prototype, "click")
        .mockImplementation(() => {});

      const { user } = await openSuperView(/Auditor[ií]a y plataforma/i);

      // Verificar orden cronológico inverso inicial (aud-new 2026-12-08 antes que aud-old 2026-12-07)
      const auditTable = screen.getByRole("table", {
        name: /Registro de auditor[ií]a/i,
      });
      const rows = within(auditTable).getAllByRole("row").slice(1);
      expect(rows).toHaveLength(2);
      expect(rows[0]).toHaveTextContent("Inició sesión en el panel");
      expect(rows[0]).toHaveTextContent("Super Admin Panelios");
      expect(rows[0]).toHaveTextContent("Super Admin");
      expect(rows[1]).toHaveTextContent("Exportó cotizaciones a CSV");
      expect(rows[1]).toHaveTextContent("Camila Rojas");
      expect(rows[1]).toHaveTextContent("Admin");

      // Descargar respaldo JSON
      vi.mocked(globalThis.fetch)
        .mockResolvedValueOnce(
          new Response(JSON.stringify({ exportedAt: "2026-12-08T16:10:00Z" }), {
            status: 200,
            headers: {
              "Content-Type": "application/json; charset=utf-8",
              "Content-Disposition":
                'attachment; filename="panelios-respaldo-2026-12-08-1610.json"',
            },
          }),
        )
        .mockResolvedValueOnce(
          jsonResponse({ total: SAMPLE_AUDIT.length, entries: SAMPLE_AUDIT }),
        );

      await user.click(
        screen.getByRole("button", { name: /Descargar respaldo JSON/i }),
      );

      await waitFor(() => {
        expect(globalThis.fetch).toHaveBeenCalledWith("/api/admin/backup", {
          method: "GET",
        });
      });
      expect(createObjectURLSpy).toHaveBeenCalledTimes(1);
      expect(revokeObjectURLSpy).toHaveBeenCalledWith("blob:panelios-backup");
      expect(await screen.findByRole("status")).toHaveTextContent(
        /panelios-respaldo-2026-12-08-1610\.json/i,
      );

      // 401 al descargar respaldo -> redirige a /ingresar
      vi.mocked(globalThis.fetch).mockResolvedValueOnce(
        jsonResponse({ ok: false, error: "No autorizado" }, 401),
      );
      await user.click(
        screen.getByRole("button", { name: /Descargar respaldo JSON/i }),
      );

      await waitFor(() => {
        expect(mockPush).toHaveBeenCalledWith("/ingresar");
      });

      createObjectURLSpy.mockRestore();
      revokeObjectURLSpy.mockRestore();
      anchorClickSpy.mockRestore();
    });

    it("muestra estado vacío limpio cuando el registro de auditoría no tiene eventos", () => {
      render(
        <AdminPlatformView
          switches={createDefaultPlatformConfig().switches}
          audit={[]}
          onToggleSwitch={vi.fn().mockResolvedValue({ ok: true })}
          onDownloadBackup={vi.fn().mockResolvedValue({ ok: true })}
        />,
      );

      expect(
        screen.getByText(/A[uú]n no hay eventos registrados/i),
      ).toBeInTheDocument();
      expect(screen.queryByRole("table")).toBeNull();
    });
  });

  // =========================================================================
  // Restricción de rol Admin (RF-5, CL-2) y Auditoría de paleta (RNF-1)
  // =========================================================================
  describe("Seguridad de rol y conformidad Platino & Aqua Volt (RF-5, RNF-1, RNF-3)", () => {
    it("no monta ninguna vista de Super Admin cuando el usuario conectado es Admin (RF-5, CL-2)", () => {
      const { container } = render(
        <AdminPanelApp
          user={COMMERCIAL_ADMIN}
          initialQuotes={[]}
          initialConfig={createDefaultPlatformConfig()}
          initialAccounts={[OWNER_SUPER_ADMIN, COMMERCIAL_ADMIN]}
          initialAudit={SAMPLE_AUDIT}
        />,
      );

      expect(container.querySelector('[data-admin-view="admins"]')).toBeNull();
      expect(container.querySelector('[data-admin-view="pricing"]')).toBeNull();
      expect(
        container.querySelector('[data-admin-view="platform"]'),
      ).toBeNull();
      expect(screen.queryByText(/Crear cuenta/i)).toBeNull();
      expect(screen.queryByText(/Descargar respaldo JSON/i)).toBeNull();
    });

    it("cumple estrictamente la paleta Platino & Aqua Volt en las 3 vistas y CSS (0 colores retirados, sin uppercase, botón destructivo #dc2626/#fef2f2)", () => {
      const files = [
        "src/components/AdminAccountsView.tsx",
        "src/components/AdminPricingView.tsx",
        "src/components/AdminPlatformView.tsx",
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
      expect(css).toMatch(/#dc2626/i);
      expect(css).toMatch(/#fef2f2/i);
      expect(css).toMatch(/#04262b/i);
      expect(css).toMatch(/#85ced1/i);
      expect(css).toMatch(/pnl-danger-btn/);
      expect(css).toMatch(/pnl-switch/);
    });
  });

  // Referencia de tipado directo para AdminPricingView
  it("renderiza AdminPricingView de forma independiente con los defaults oficiales", () => {
    render(
      <AdminPricingView
        config={createDefaultPlatformConfig()}
        onSavePricingAndTariffs={vi.fn().mockResolvedValue({ ok: true })}
        onRestoreDefaults={vi.fn().mockResolvedValue({ ok: true })}
      />,
    );
    expect(
      screen.getByRole("button", { name: /Guardar precios y tarifas/i }),
    ).toBeInTheDocument();
  });
});
