import fs from "node:fs";
import path from "node:path";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdminLoginForm } from "@/components/AdminLoginForm";
import {
  GENERIC_LOGIN_ERROR,
  SUSPENDED_ACCOUNT_ERROR,
} from "@/lib/admin-auth-logic";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";

const mockPush = vi.fn();
const mockRefresh = vi.fn();

vi.mock("next/navigation", () => ({
  useRouter: () => ({
    push: mockPush,
    refresh: mockRefresh,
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

describe("AdminLoginForm (Spec 009 T6 — RF-7, RF-9, RF-10, RF-11, RNF-1, RNF-3, RNF-4)", () => {
  const originalFetch = globalThis.fetch;

  beforeEach(() => {
    vi.clearAllMocks();
    globalThis.fetch = vi.fn();
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
  });

  it("renderiza vista dedicada clara con PaneliosLogo 3A, un único h1, campos accesibles, botón Ingresar y retorno a '/'", () => {
    const { container } = render(<AdminLoginForm />);

    expect(container.querySelector("footer")).toBeNull();
    expect(container.querySelector("nav")).toBeNull();

    const headings = screen.getAllByRole("heading", { level: 1 });
    expect(headings).toHaveLength(1);
    expect(headings[0].textContent).toMatch(/Acceso al panel/i);

    const logoSvg = container.querySelector('svg[viewBox="0 0 120 74"]');
    expect(logoSvg).not.toBeNull();
    expect(logoSvg?.querySelectorAll("polygon")).toHaveLength(11);
    expect(container.textContent).toContain("PANELIOS");
    expect(container.textContent).not.toMatch(/solar\s*wave/i);

    const emailInput = screen.getByLabelText(/Correo electrónico/i);
    expect(emailInput).toHaveAttribute("type", "email");

    const passwordInput = screen.getByLabelText(/^Contraseña$/i);
    expect(passwordInput).toHaveAttribute("type", "password");

    const submitButton = screen.getByRole("button", { name: /^Ingresar$/i });
    expect(submitButton).toHaveAttribute("type", "submit");
    expect(submitButton).not.toBeDisabled();

    const backLink = screen.getByRole("link", { name: /Volver a Panelios/i });
    expect(backLink).toHaveAttribute("href", "/");
  });

  it("permite alternar la visibilidad de la contraseña de forma accesible (aria-label y aria-pressed)", async () => {
    const user = userEvent.setup();
    render(<AdminLoginForm />);

    const passwordInput = screen.getByLabelText(/^Contraseña$/i);
    const toggleButton = screen.getByRole("button", {
      name: /Mostrar contraseña/i,
    });

    expect(passwordInput).toHaveAttribute("type", "password");
    expect(toggleButton).toHaveAttribute("aria-pressed", "false");

    await user.click(toggleButton);

    expect(passwordInput).toHaveAttribute("type", "text");
    const hideButton = screen.getByRole("button", {
      name: /Ocultar contraseña/i,
    });
    expect(hideButton).toHaveAttribute("aria-pressed", "true");

    await user.click(hideButton);

    expect(passwordInput).toHaveAttribute("type", "password");
    expect(
      screen.getByRole("button", { name: /Mostrar contraseña/i }),
    ).toHaveAttribute("aria-pressed", "false");
  });

  it("valida campos vacíos y formato de correo inválido en cliente sin invocar fetch (RF-10)", async () => {
    const user = userEvent.setup();
    render(<AdminLoginForm />);

    await user.click(screen.getByRole("button", { name: /^Ingresar$/i }));

    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(screen.getByLabelText(/Correo electrónico/i)).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByLabelText(/^Contraseña$/i)).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      /correo electrónico/i,
    );

    await user.type(
      screen.getByLabelText(/Correo electrónico/i),
      "correo-invalido",
    );
    await user.type(screen.getByLabelText(/^Contraseña$/i), "secreto123");
    await user.click(screen.getByRole("button", { name: /^Ingresar$/i }));

    expect(globalThis.fetch).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent(/formato válido/i);
  });

  it("muestra exactamente 'Correo o contraseña incorrectos' en role='alert' cuando el servidor responde 401 (RF-10)", async () => {
    const user = userEvent.setup();
    vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify({ ok: false, error: GENERIC_LOGIN_ERROR }),
        {
          status: 401,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    render(<AdminLoginForm />);

    await user.type(
      screen.getByLabelText(/Correo electrónico/i),
      "admin@panelios.cl",
    );
    await user.type(screen.getByLabelText(/^Contraseña$/i), "clave-erronea");
    await user.click(screen.getByRole("button", { name: /^Ingresar$/i }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(GENERIC_LOGIN_ERROR);
    expect(mockPush).not.toHaveBeenCalled();
    expect(mockRefresh).not.toHaveBeenCalled();
  });

  it("muestra el aviso claro de cuenta suspendida en role='alert' cuando el servidor responde 403 (RF-11)", async () => {
    const user = userEvent.setup();
    vi.mocked(globalThis.fetch).mockResolvedValueOnce(
      new Response(
        JSON.stringify({ ok: false, error: SUSPENDED_ACCOUNT_ERROR }),
        {
          status: 403,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    render(<AdminLoginForm />);

    await user.type(
      screen.getByLabelText(/Correo electrónico/i),
      "suspendido@panelios.cl",
    );
    await user.type(screen.getByLabelText(/^Contraseña$/i), "Panelios2026!");
    await user.click(screen.getByRole("button", { name: /^Ingresar$/i }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent(/suspendida/i);
    expect(mockPush).not.toHaveBeenCalled();
  });

  it("muestra estado de carga durante el envío y redirige a '/administrador' tras login exitoso (RF-7, RF-9)", async () => {
    const user = userEvent.setup();

    let resolveFetch!: (response: Response) => void;
    const pendingResponse = new Promise<Response>((resolve) => {
      resolveFetch = resolve;
    });
    vi.mocked(globalThis.fetch).mockReturnValueOnce(pendingResponse);

    render(<AdminLoginForm />);

    await user.type(
      screen.getByLabelText(/Correo electrónico/i),
      "  SUPERADMIN@PANELIOS.CL  ",
    );
    await user.type(
      screen.getByLabelText(/^Contraseña$/i),
      "PaneliosSuper2026!",
    );

    const submitButton = screen.getByRole("button", { name: /^Ingresar$/i });
    fireEvent.submit(submitButton.closest("form")!);

    await waitFor(() => {
      const loadingBtn = screen.getByRole("button", { name: /Ingresando/i });
      expect(loadingBtn).toBeDisabled();
      expect(loadingBtn).toHaveAttribute("aria-busy", "true");
    });

    resolveFetch(
      new Response(
        JSON.stringify({
          ok: true,
          user: {
            id: "acc-owner",
            name: "Super Admin Panelios",
            email: "superadmin@panelios.cl",
            role: "Super Admin",
            status: "Activo",
            isOwner: true,
            createdAt: "2026-12-01T00:00:00.000Z",
            lastLoginAt: "2026-12-08T12:00:00.000Z",
          },
        }),
        {
          status: 200,
          headers: { "Content-Type": "application/json" },
        },
      ),
    );

    await waitFor(() => {
      expect(mockPush).toHaveBeenCalledWith("/administrador");
      expect(mockRefresh).toHaveBeenCalledTimes(1);
    });

    expect(globalThis.fetch).toHaveBeenCalledWith("/api/admin/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: "superadmin@panelios.cl",
        password: "PaneliosSuper2026!",
      }),
    });
  });

  it("maneja fallos de red mostrando alerta accesible y rehabilitando el botón", async () => {
    const user = userEvent.setup();
    vi.mocked(globalThis.fetch).mockRejectedValueOnce(new Error("Network down"));

    render(<AdminLoginForm />);

    await user.type(
      screen.getByLabelText(/Correo electrónico/i),
      "admin@panelios.cl",
    );
    await user.type(screen.getByLabelText(/^Contraseña$/i), "PaneliosAdmin2026!");
    await user.click(screen.getByRole("button", { name: /^Ingresar$/i }));

    const alert = await screen.findByRole("alert");
    expect(alert.textContent).toMatch(/conexión|intentarlo|servidor/i);
    expect(screen.getByRole("button", { name: /^Ingresar$/i })).not.toBeDisabled();
  });

  it("cumple estrictamente Platino & Aqua Volt (0 colores retirados, Logo 3A #0b1526, bordes #b6c2cc/#64748b, foco #2a7d81, >= 44 px, sin uppercase, reduced-motion)", () => {
    const css = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/admin-login.css"),
      "utf-8",
    );
    const tsx = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/AdminLoginForm.tsx"),
      "utf-8",
    );

    expect(findRetiredPaletteMatches(css)).toEqual([]);
    expect(findRetiredPaletteMatches(tsx)).toEqual([]);

    expect(css).toMatch(/#ffffff/i);
    expect(css).toMatch(/#edf1f4/i);
    expect(css).toMatch(/#0b1526/i);
    expect(css).toMatch(/#b6c2cc/i);
    expect(css).toMatch(/#64748b/i);
    expect(css).toMatch(/#2a7d81/i);
    expect(css).toMatch(/#216468/i);
    expect(css).toMatch(/#dc2626/i);
    expect(css).toMatch(/#fef2f2/i);
    expect(css).toMatch(/min-height:\s*44px/);
    expect(css).toMatch(/:focus-visible/);
    expect(css).toMatch(/prefers-reduced-motion:\s*reduce/);
    expect(css).not.toMatch(/text-transform:\s*uppercase/i);
  });
});
