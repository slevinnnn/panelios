// @vitest-environment node
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  ADMIN_SESSION_COOKIE_NAME,
  DEFAULT_DEV_ADMIN_EMAIL,
  DEFAULT_DEV_ADMIN_PASSWORD,
  DEFAULT_DEV_SUPERADMIN_EMAIL,
  DEFAULT_DEV_SUPERADMIN_PASSWORD,
  authenticateWithCredentials,
  listPublicAccounts,
  updateAdminAccountStatus,
} from "@/lib/server/admin-auth";

class MockNextRedirect extends Error {
  readonly destination: string;
  constructor(destination: string) {
    super(`NEXT_REDIRECT:${destination}`);
    this.destination = destination;
  }
}

const mockRedirect = vi.fn((url: string): never => {
  throw new MockNextRedirect(url);
});

const cookieJar = new Map<string, string>();

vi.mock("next/navigation", () => ({
  redirect: (url: string) => mockRedirect(url),
  useRouter: () => ({
    push: vi.fn(),
    refresh: vi.fn(),
  }),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn(async () => ({
    get: (name: string) => {
      const value = cookieJar.get(name);
      return value ? { name, value } : undefined;
    },
    set: (name: string, value: string) => {
      cookieJar.set(name, value);
    },
    delete: (name: string) => {
      cookieJar.delete(name);
    },
  })),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) =>
    React.createElement("a", { href, ...rest }, children),
}));

import IngresarPage, { dynamic as ingresarDynamic } from "@/app/ingresar/page";
import AdministradorPage, {
  dynamic as adminPageDynamic,
} from "@/app/administrador/page";
import AdministradorCatchAllPage, {
  dynamic as adminCatchAllDynamic,
} from "@/app/administrador/[...slug]/page";
import AdminAliasPage, {
  dynamic as adminAliasDynamic,
} from "@/app/admin/page";
import AdminAliasCatchAllPage, {
  dynamic as adminAliasCatchAllDynamic,
} from "@/app/admin/[...slug]/page";

async function expectServerRedirect(
  action: () => Promise<unknown>,
  expectedDestination: string,
) {
  let caught: unknown;
  try {
    await action();
  } catch (err) {
    caught = err;
  }
  expect(caught).toBeInstanceOf(MockNextRedirect);
  expect((caught as MockNextRedirect).destination).toBe(expectedDestination);
}

describe("Protección de rutas en servidor (/ingresar, /administrador, /administrador/*, /admin, /admin/* — Spec 009 T6)", () => {
  let tempDir = "";
  let prevDataDir: string | undefined;

  beforeEach(async () => {
    vi.clearAllMocks();
    cookieJar.clear();
    prevDataDir = process.env.PANELIOS_DATA_DIR;
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "panelios-routes-test-"));
    process.env.PANELIOS_DATA_DIR = tempDir;
  });

  afterEach(async () => {
    if (prevDataDir === undefined) {
      delete process.env.PANELIOS_DATA_DIR;
    } else {
      process.env.PANELIOS_DATA_DIR = prevDataDir;
    }
    if (tempDir) {
      await fs.rm(tempDir, { recursive: true, force: true });
      tempDir = "";
    }
  });

  it("declara force-dynamic en todas las páginas protegidas y en /ingresar", () => {
    expect(ingresarDynamic).toBe("force-dynamic");
    expect(adminPageDynamic).toBe("force-dynamic");
    expect(adminCatchAllDynamic).toBe("force-dynamic");
    expect(adminAliasDynamic).toBe("force-dynamic");
    expect(adminAliasCatchAllDynamic).toBe("force-dynamic");
  });

  it("sin sesión redirige desde servidor a /ingresar en /administrador, /administrador/*, /admin y /admin/* (RF-2, RF-3, CL-1)", async () => {
    await expectServerRedirect(() => AdministradorPage(), "/ingresar");
    await expectServerRedirect(
      () =>
        AdministradorCatchAllPage({
          params: Promise.resolve({ slug: ["cuentas"] }),
        }),
      "/ingresar",
    );
    await expectServerRedirect(() => AdminAliasPage(), "/ingresar");
    await expectServerRedirect(
      () =>
        AdminAliasCatchAllPage({
          params: Promise.resolve({ slug: ["cotizaciones", "123"] }),
        }),
      "/ingresar",
    );
  });

  it("con cookie inválida o manipulada redirige desde servidor a /ingresar sin exponer vistas del panel (RF-3, CL-1)", async () => {
    cookieJar.set(ADMIN_SESSION_COOKIE_NAME, "token-forjado-invalido");

    await expectServerRedirect(() => AdministradorPage(), "/ingresar");
    await expectServerRedirect(() => AdminAliasPage(), "/ingresar");

    const loginElement = await IngresarPage();
    const html = renderToStaticMarkup(loginElement as React.ReactElement);
    expect(html).toContain("Acceso al panel");
    expect(html).toContain("PANELIOS");
  });

  it("sin sesión /ingresar renderiza el formulario de acceso dedicado", async () => {
    const element = await IngresarPage();
    const html = renderToStaticMarkup(element as React.ReactElement);

    expect(mockRedirect).not.toHaveBeenCalled();
    expect(html).toContain("Acceso al panel");
    expect(html).toContain("PANELIOS");
    expect(html).toContain('href="/"');
  });

  it("con sesión activa válida /ingresar, /admin, /admin/* y /administrador/* redirigen a /administrador y /administrador renderiza vista autenticada (RF-2, RF-6)", async () => {
    const auth = await authenticateWithCredentials({
      email: DEFAULT_DEV_SUPERADMIN_EMAIL,
      password: DEFAULT_DEV_SUPERADMIN_PASSWORD,
    });
    expect(auth.ok).toBe(true);
    if (!auth.ok) return;

    cookieJar.set(ADMIN_SESSION_COOKIE_NAME, auth.token);

    await expectServerRedirect(() => IngresarPage(), "/administrador");
    await expectServerRedirect(() => AdminAliasPage(), "/administrador");
    await expectServerRedirect(
      () =>
        AdminAliasCatchAllPage({
          params: Promise.resolve({ slug: ["resumen"] }),
        }),
      "/administrador",
    );
    await expectServerRedirect(
      () =>
        AdministradorCatchAllPage({
          params: Promise.resolve({ slug: ["cualquier-subruta"] }),
        }),
      "/administrador",
    );

    const adminElement = await AdministradorPage();
    const html = renderToStaticMarkup(adminElement as React.ReactElement);
    expect(html).toContain('data-admin-authenticated="true"');
    expect(html).toContain(auth.user.name);
    expect(html).toContain(auth.user.role);
  });

  it("si una cuenta activa es suspendida mientras tiene sesión abierta, la siguiente visita a /administrador redirige a /ingresar (RF-11, CL-9)", async () => {
    const adminAuth = await authenticateWithCredentials({
      email: DEFAULT_DEV_ADMIN_EMAIL,
      password: DEFAULT_DEV_ADMIN_PASSWORD,
    });
    expect(adminAuth.ok).toBe(true);
    if (!adminAuth.ok) return;

    cookieJar.set(ADMIN_SESSION_COOKIE_NAME, adminAuth.token);

    const accounts = await listPublicAccounts();
    const owner = accounts.find((acc) => acc.isOwner);
    expect(owner).toBeDefined();
    if (!owner) return;

    const suspendResult = await updateAdminAccountStatus(
      adminAuth.user.id,
      "Suspendido",
      owner,
    );
    expect(suspendResult.ok).toBe(true);

    await expectServerRedirect(() => AdministradorPage(), "/ingresar");
    await expectServerRedirect(() => AdminAliasPage(), "/ingresar");

    const loginElement = await IngresarPage();
    const html = renderToStaticMarkup(loginElement as React.ReactElement);
    expect(html).toContain("Acceso al panel");
  });
});
