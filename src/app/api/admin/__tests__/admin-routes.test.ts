// @vitest-environment node
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  GENERIC_LOGIN_ERROR,
  PRODUCTION_UNCONFIGURED_ERROR,
  SUSPENDED_ACCOUNT_ERROR,
} from "@/lib/admin-auth-logic";
import { DEFAULT_PLATFORM_CONFIG } from "@/lib/admin-config-logic";
import { CSV_HEADERS } from "@/lib/admin-quotes-logic";
import {
  readAuditEntries,
  readPlatformConfig,
  writeRawQuotes,
} from "@/lib/server/admin-storage";
import {
  ADMIN_SESSION_COOKIE_NAME,
  DEFAULT_DEV_ADMIN_EMAIL,
  DEFAULT_DEV_ADMIN_PASSWORD,
  DEFAULT_DEV_SUPERADMIN_EMAIL,
  DEFAULT_DEV_SUPERADMIN_PASSWORD,
  authenticateWithCredentials,
  createAdminAccount,
  updateAdminAccountStatus,
} from "@/lib/server/admin-auth";

import * as loginRoute from "@/app/api/admin/auth/login/route";
import * as logoutRoute from "@/app/api/admin/auth/logout/route";
import * as meRoute from "@/app/api/admin/auth/me/route";
import * as quoteByIdRoute from "@/app/api/admin/cotizaciones/[id]/route";
import * as quoteExportRoute from "@/app/api/admin/cotizaciones/export/route";
import * as accountsRoute from "@/app/api/admin/accounts/route";
import * as accountByIdRoute from "@/app/api/admin/accounts/[id]/route";
import * as publicPlatformConfigRoute from "@/app/api/platform-config/route";
import * as adminPlatformConfigRoute from "@/app/api/admin/platform-config/route";
import * as auditRoute from "@/app/api/admin/audit/route";
import * as backupRoute from "@/app/api/admin/backup/route";

const cookieJar = new Map<string, string>();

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

let tempDir = "";
let previousDataDir: string | undefined;

function jsonRequest(url: string, method: string, body?: unknown): Request {
  return new Request(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

async function loginThroughApi(email: string, password: string) {
  const res = await loginRoute.POST(
    jsonRequest("http://localhost/api/admin/auth/login", "POST", {
      email,
      password,
    })
  );
  const token = res.cookies.get(ADMIN_SESSION_COOKIE_NAME)?.value;
  if (token) {
    cookieJar.set(ADMIN_SESSION_COOKIE_NAME, token);
  }
  return { res, token };
}

beforeEach(async () => {
  cookieJar.clear();
  previousDataDir = process.env.PANELIOS_DATA_DIR;
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "panelios-admin-routes-"));
  process.env.PANELIOS_DATA_DIR = tempDir;
});

afterEach(async () => {
  cookieJar.clear();
  if (previousDataDir === undefined) {
    delete process.env.PANELIOS_DATA_DIR;
  } else {
    process.env.PANELIOS_DATA_DIR = previousDataDir;
  }
  if (tempDir) {
    await fs.rm(tempDir, { recursive: true, force: true });
    tempDir = "";
  }
});

describe("Route Handlers — runtime nodejs y dynamic force-dynamic", () => {
  it("todos los Route Handlers declaran runtime nodejs y dynamic force-dynamic", () => {
    const handlers = [
      loginRoute,
      logoutRoute,
      meRoute,
      quoteByIdRoute,
      quoteExportRoute,
      accountsRoute,
      accountByIdRoute,
      publicPlatformConfigRoute,
      adminPlatformConfigRoute,
      auditRoute,
      backupRoute,
    ];
    for (const mod of handlers) {
      expect(mod.runtime).toBe("nodejs");
      expect(mod.dynamic).toBe("force-dynamic");
    }
  });
});

describe("Protección 401 sin sesión en todas las rutas /api/admin/* (RF-4, CL-1)", () => {
  it("rechaza con 401 toda ruta protegida /api/admin/* cuando no hay sesión", async () => {
    const responses = await Promise.all([
      meRoute.GET(),
      quoteByIdRoute.PATCH(
        jsonRequest("http://localhost/api/admin/cotizaciones/PNL-1", "PATCH", {
          status: "Contactado",
        }),
        { params: Promise.resolve({ id: "PNL-1" }) }
      ),
      quoteExportRoute.GET(
        new Request("http://localhost/api/admin/cotizaciones/export")
      ),
      accountsRoute.GET(),
      accountsRoute.POST(
        jsonRequest("http://localhost/api/admin/accounts", "POST", {
          name: "Nuevo",
          email: "nuevo@panelios.cl",
          password: "Password2026!",
          role: "Admin",
        })
      ),
      accountByIdRoute.PATCH(
        jsonRequest("http://localhost/api/admin/accounts/acc-2", "PATCH", {
          status: "Suspendido",
        }),
        { params: Promise.resolve({ id: "acc-2" }) }
      ),
      accountByIdRoute.DELETE(
        new Request("http://localhost/api/admin/accounts/acc-2", {
          method: "DELETE",
        }),
        { params: Promise.resolve({ id: "acc-2" }) }
      ),
      adminPlatformConfigRoute.GET(),
      adminPlatformConfigRoute.PUT(
        jsonRequest("http://localhost/api/admin/platform-config", "PUT", {
          switches: { maintenanceMode: true },
        })
      ),
      auditRoute.GET(),
      backupRoute.GET(),
    ]);

    for (const res of responses) {
      expect(res.status).toBe(401);
      expect(res.headers.get("cache-control")).toContain("no-store");
    }
  });
});

describe("Autenticación /api/admin/auth/* (RF-8, RF-9, RF-10, RF-11, RF-12, CL-9)", () => {
  it("login sin enumeración de correos, aviso suspendido solo con match exacto, cookie HttpOnly, /me y /logout", async () => {
    // Validación de campos vacíos / correo inválido -> 400
    const badFormat = await loginRoute.POST(
      jsonRequest("http://localhost/api/admin/auth/login", "POST", {
        email: "correo-invalido",
        password: "",
      })
    );
    expect(badFormat.status).toBe(400);

    // Correo inexistente -> 401 genérico
    const unknownUser = await loginRoute.POST(
      jsonRequest("http://localhost/api/admin/auth/login", "POST", {
        email: "noexiste@panelios.cl",
        password: "Password2026!",
      })
    );
    expect(unknownUser.status).toBe(401);
    expect((await unknownUser.json()).error).toBe(GENERIC_LOGIN_ERROR);

    // Contraseña incorrecta -> 401 mismo mensaje genérico
    const wrongPass = await loginRoute.POST(
      jsonRequest("http://localhost/api/admin/auth/login", "POST", {
        email: DEFAULT_DEV_ADMIN_EMAIL,
        password: "clave-incorrecta",
      })
    );
    expect(wrongPass.status).toBe(401);
    expect((await wrongPass.json()).error).toBe(GENERIC_LOGIN_ERROR);

    // Login exitoso como Super Admin -> 200 + cookie HttpOnly + auditoría
    const superLogin = await loginThroughApi(
      DEFAULT_DEV_SUPERADMIN_EMAIL,
      DEFAULT_DEV_SUPERADMIN_PASSWORD
    );
    expect(superLogin.res.status).toBe(200);
    expect(superLogin.token).toBeTruthy();
    const setCookieHeader = superLogin.res.headers.get("set-cookie") ?? "";
    expect(setCookieHeader).toContain(`${ADMIN_SESSION_COOKIE_NAME}=`);
    expect(setCookieHeader.toLowerCase()).toContain("httponly");

    const superBody = await superLogin.res.json();
    expect(superBody.ok).toBe(true);
    expect(superBody.user.role).toBe("Super Admin");
    expect(JSON.stringify(superBody)).not.toContain("passwordHash");
    expect(JSON.stringify(superBody)).not.toContain("salt");

    // GET /me con sesión activa -> 200
    const meActive = await meRoute.GET();
    expect(meActive.status).toBe(200);
    const meData = await meActive.json();
    expect(meData.authenticated).toBe(true);
    expect(meData.user.email).toBe(DEFAULT_DEV_SUPERADMIN_EMAIL);

    // Suspender la cuenta Admin y verificar comportamiento de login
    const accountsRes = await accountsRoute.GET();
    const { accounts } = await accountsRes.json();
    const adminAcc = accounts.find(
      (a: { role: string }) => a.role === "Admin"
    );
    expect(adminAcc).toBeDefined();

    await updateAdminAccountStatus(adminAcc.id, "Suspendido", superBody.user);

    // Cuenta suspendida con clave INCORRECTA -> 401 genérico (sin revelar estado)
    const suspWrongPass = await loginRoute.POST(
      jsonRequest("http://localhost/api/admin/auth/login", "POST", {
        email: DEFAULT_DEV_ADMIN_EMAIL,
        password: "otra-clave-mala",
      })
    );
    expect(suspWrongPass.status).toBe(401);
    expect((await suspWrongPass.json()).error).toBe(GENERIC_LOGIN_ERROR);

    // Cuenta suspendida con credenciales EXACTAS -> 403 con aviso suspendido
    const suspExact = await loginRoute.POST(
      jsonRequest("http://localhost/api/admin/auth/login", "POST", {
        email: DEFAULT_DEV_ADMIN_EMAIL,
        password: DEFAULT_DEV_ADMIN_PASSWORD,
      })
    );
    expect(suspExact.status).toBe(403);
    expect((await suspExact.json()).error).toBe(SUSPENDED_ACCOUNT_ERROR);

    // Logout invalida sesión, limpia cookie y registra auditoría
    const logoutRes = await logoutRoute.POST();
    expect(logoutRes.status).toBe(200);
    expect(logoutRes.headers.get("set-cookie") ?? "").toContain("Max-Age=0");
    expect(cookieJar.has(ADMIN_SESSION_COOKIE_NAME)).toBe(false);

    // Reutilizar el token antiguo en cookieJar -> /me responde 401
    cookieJar.set(ADMIN_SESSION_COOKIE_NAME, superLogin.token!);
    const meAfterLogout = await meRoute.GET();
    expect(meAfterLogout.status).toBe(401);

    const audit = await readAuditEntries();
    expect(audit.some((e) => /inició sesión/i.test(e.action))).toBe(true);
    expect(audit.some((e) => /cerró sesión/i.test(e.action))).toBe(true);
  });

  it("login responde 503 fail-closed en producción cuando faltan credenciales en entorno (RF-8)", async () => {
    const prevNodeEnv = process.env.NODE_ENV;
    const prevSuperEmail = process.env.PANELIOS_SUPERADMIN_EMAIL;
    const prevSuperPass = process.env.PANELIOS_SUPERADMIN_PASSWORD;
    try {
      (process.env as Record<string, string | undefined>).NODE_ENV =
        "production";
      delete process.env.PANELIOS_SUPERADMIN_EMAIL;
      delete process.env.PANELIOS_SUPERADMIN_PASSWORD;

      const res = await loginRoute.POST(
        jsonRequest("http://localhost/api/admin/auth/login", "POST", {
          email: DEFAULT_DEV_SUPERADMIN_EMAIL,
          password: DEFAULT_DEV_SUPERADMIN_PASSWORD,
        })
      );
      expect(res.status).toBe(503);
      expect((await res.json()).error).toBe(PRODUCTION_UNCONFIGURED_ERROR);
    } finally {
      (process.env as Record<string, string | undefined>).NODE_ENV = prevNodeEnv;
      if (prevSuperEmail !== undefined)
        process.env.PANELIOS_SUPERADMIN_EMAIL = prevSuperEmail;
      if (prevSuperPass !== undefined)
        process.env.PANELIOS_SUPERADMIN_PASSWORD = prevSuperPass;
    }
  });
});

describe("Autorización 403 para rol Admin en rutas exclusivas de Super Admin (RF-5, CL-2)", () => {
  it("bloquea con 403 a un usuario Admin en cuentas, precios/plataforma, auditoría y respaldo", async () => {
    const login = await loginThroughApi(
      DEFAULT_DEV_ADMIN_EMAIL,
      DEFAULT_DEV_ADMIN_PASSWORD
    );
    expect(login.res.status).toBe(200);

    const forbiddenResponses = await Promise.all([
      accountsRoute.GET(),
      accountsRoute.POST(
        jsonRequest("http://localhost/api/admin/accounts", "POST", {
          name: "Intento",
          email: "intento@panelios.cl",
          password: "Password2026!",
          role: "Admin",
        })
      ),
      accountByIdRoute.PATCH(
        jsonRequest("http://localhost/api/admin/accounts/acc-owner", "PATCH", {
          status: "Suspendido",
        }),
        { params: Promise.resolve({ id: "acc-owner" }) }
      ),
      accountByIdRoute.DELETE(
        new Request("http://localhost/api/admin/accounts/acc-owner", {
          method: "DELETE",
        }),
        { params: Promise.resolve({ id: "acc-owner" }) }
      ),
      adminPlatformConfigRoute.GET(),
      adminPlatformConfigRoute.PUT(
        jsonRequest("http://localhost/api/admin/platform-config", "PUT", {
          switches: { maintenanceMode: true },
        })
      ),
      auditRoute.GET(),
      backupRoute.GET(),
    ]);

    for (const res of forbiddenResponses) {
      expect(res.status).toBe(403);
    }
  });
});

describe("Cotizaciones administrables (PATCH) y Exportación CSV (RF-20, RF-21, RF-22, CL-3, CL-8)", () => {
  it("permite a Admin actualizar estado y nota interna, valida estados y registra auditoría", async () => {
    await writeRawQuotes([
      {
        id: "PNL-9001",
        createdAt: "2026-12-07T12:00:00.000Z",
        status: "Aún sin contactar",
        sistema: "On-Grid",
        techo: "zinc",
        ubicacion: {
          comuna: "Ñuñoa",
          address: "Irarrázaval 2500",
          utility: "Enel",
          lat: -33.4569,
          lng: -70.6036,
        },
        contacto: {
          nombre: "María González",
          telefono: "+56912345678",
          email: "maria@ejemplo.cl",
        },
        calculo: {
          panels: 8,
          panelType: "Tier 1 Monocristalino 580W",
          kwp: 4.64,
          batteryCount: 0,
          totalCostClp: 3944000,
          monthlyBenefitClp: 85000,
        },
      },
    ]);

    await loginThroughApi(DEFAULT_DEV_ADMIN_EMAIL, DEFAULT_DEV_ADMIN_PASSWORD);

    // Estado heredado / inválido rechazado con 400
    const invalidStatus = await quoteByIdRoute.PATCH(
      jsonRequest(
        "http://localhost/api/admin/cotizaciones/PNL-9001",
        "PATCH",
        { status: "Aún sin contactar" }
      ),
      { params: Promise.resolve({ id: "PNL-9001" }) }
    );
    expect(invalidStatus.status).toBe(400);

    // Cotización inexistente -> 404
    const notFound = await quoteByIdRoute.PATCH(
      jsonRequest(
        "http://localhost/api/admin/cotizaciones/PNL-NOEXISTE",
        "PATCH",
        { status: "Contactado" }
      ),
      { params: Promise.resolve({ id: "PNL-NOEXISTE" }) }
    );
    expect(notFound.status).toBe(404);

    // Actualización válida de estado + nota
    const updatedRes = await quoteByIdRoute.PATCH(
      jsonRequest(
        "http://localhost/api/admin/cotizaciones/PNL-9001",
        "PATCH",
        {
          status: "Visita técnica",
          notes: "Agendada visita viernes 10:00 hrs",
        }
      ),
      { params: Promise.resolve({ id: "PNL-9001" }) }
    );
    expect(updatedRes.status).toBe(200);
    const updatedData = await updatedRes.json();
    expect(updatedData.ok).toBe(true);
    expect(updatedData.quote.status).toBe("Visita técnica");
    expect(updatedData.quote.notes).toBe("Agendada visita viernes 10:00 hrs");

    const audit = await readAuditEntries();
    expect(audit.some((e) => e.action.includes("PNL-9001"))).toBe(true);
  });

  it("exportación CSV responde 409 sin filas y descarga CSV UTF-8 BOM de 18 columnas con neutralización de fórmulas y auditoría en >= 1", async () => {
    await loginThroughApi(DEFAULT_DEV_ADMIN_EMAIL, DEFAULT_DEV_ADMIN_PASSWORD);

    // Base vacía -> 409 con mensaje determinista exacto
    const emptyRes = await quoteExportRoute.GET(
      new Request("http://localhost/api/admin/cotizaciones/export")
    );
    expect(emptyRes.status).toBe(409);
    const emptyBody = await emptyRes.json();
    expect(emptyBody.error).toBe(
      "No hay cotizaciones para exportar con los filtros actuales"
    );

    const auditBeforeExport = await readAuditEntries();
    expect(auditBeforeExport.some((e) => /csv/i.test(e.action))).toBe(false);

    // Insertar 2 cotizaciones incluyendo caracteres especiales e inyección de fórmulas (CL-8)
    await writeRawQuotes([
      {
        id: "PNL-9100",
        createdAt: "2026-12-08T10:00:00.000Z",
        status: "Contactado",
        notes: "=SUM(A1:A2)\nSegunda línea",
        sistema: "Híbrido",
        techo: "teja-chilena",
        ubicacion: {
          comuna: "Providencia",
          address: 'Av. Providencia 1200, "Depto 4"',
          utility: "Enel",
        },
        contacto: {
          nombre: "=HYPERLINK(\"http://evil\")",
          telefono: "+56955554444",
          email: "contacto@ejemplo.cl",
        },
        calculo: {
          panels: 10,
          panelType: "Full Black 445W",
          kwp: 4.45,
          batteryCount: 1,
          totalCostClp: 5394000,
          monthlyBenefitClp: 98000,
        },
      },
      {
        id: "PNL-9101",
        createdAt: "2026-12-08T09:00:00.000Z",
        status: "Descartado",
        notes: "",
        sistema: "On-Grid",
        techo: "zinc",
        ubicacion: {
          comuna: "Maipú",
          address: "Pajaritos 500",
          utility: "CGE",
        },
        contacto: {
          nombre: "Carlos Díaz",
          telefono: "+56933332222",
          email: "carlos@ejemplo.cl",
        },
      },
    ]);

    // Filtros que devuelven 0 filas -> 409
    const filteredEmpty = await quoteExportRoute.GET(
      new Request(
        "http://localhost/api/admin/cotizaciones/export?system=Off-Grid"
      )
    );
    expect(filteredEmpty.status).toBe(409);

    // Filtro por estado=Contactado -> 1 fila en CSV
    const csvRes = await quoteExportRoute.GET(
      new Request(
        "http://localhost/api/admin/cotizaciones/export?status=Contactado"
      )
    );
    expect(csvRes.status).toBe(200);
    expect(csvRes.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(csvRes.headers.get("content-disposition")).toContain("attachment;");
    expect(csvRes.headers.get("content-disposition")).toContain(".csv");

    const csvBytes = new Uint8Array(await csvRes.arrayBuffer());
    // UTF-8 BOM exacto en los bytes HTTP (EF BB BF) para compatibilidad Excel
    expect(Array.from(csvBytes.slice(0, 3))).toEqual([0xef, 0xbb, 0xbf]);

    const csvText = new TextDecoder("utf-8", { ignoreBOM: true }).decode(
      csvBytes
    );
    expect(csvText.startsWith("\uFEFF")).toBe(true);
    const firstLine = csvText.slice(1).split("\r\n")[0];
    expect(firstLine).toBe(CSV_HEADERS.join(","));
    expect(csvText).toContain("PNL-9100");
    expect(csvText).not.toContain("PNL-9101");
    // Neutralización de fórmulas (CL-8)
    expect(csvText).toContain("'=HYPERLINK");
    expect(csvText).toContain("'+56955554444");
    expect(csvText).toContain("'=SUM(A1:A2)");

    // Auditoría registrada
    const auditAfterExport = await readAuditEntries();
    expect(auditAfterExport.some((e) => /csv/i.test(e.action))).toBe(true);
  });
});

describe("Exportación CSV filtrada por período (Spec 014 — RF-5, RF-10, CL-3, CL-4, CL-7, CL-8)", () => {
  async function seedPeriodQuotes() {
    await writeRawQuotes([
      {
        id: "PNL-APR-1",
        createdAt: "2026-04-15T14:00:00.000Z", // Abril 2026 en America/Santiago
        status: "Contactado",
        sistema: "Híbrido",
        techo: "teja-chilena",
        ubicacion: {
          comuna: "Las Condes",
          address: "Av. Apoquindo 4500",
          utility: "Enel",
        },
        contacto: {
          nombre: "Ana Morales",
          telefono: "+56911112222",
          email: "ana@ejemplo.cl",
        },
      },
      {
        id: "PNL-APR-UTC-EDGE",
        createdAt: "2026-05-01T01:30:00.000Z", // 30 abril 2026 21:30 en America/Santiago (UTC-4) -> CL-4
        status: "Nuevo",
        sistema: "On-Grid",
        techo: "zinc",
        ubicacion: {
          comuna: "Providencia",
          address: "Av. Nueva Providencia 1800",
          utility: "Enel",
        },
        contacto: {
          nombre: "Bruno Silva",
          telefono: "+56922223333",
          email: "bruno@ejemplo.cl",
        },
      },
      {
        id: "PNL-MAY-1",
        createdAt: "2026-05-10T15:00:00.000Z", // Mayo 2026 en America/Santiago
        status: "Visita técnica",
        sistema: "Híbrido",
        techo: "zinc",
        ubicacion: {
          comuna: "Las Condes",
          address: "Av. Colón 3100",
          utility: "Enel",
        },
        contacto: {
          nombre: "Carla Rojas",
          telefono: "+56933334444",
          email: "carla@ejemplo.cl",
        },
      },
      {
        id: "PNL-2025-DEC",
        createdAt: "2026-01-01T01:30:00.000Z", // 31 dic 2025 22:30 en America/Santiago (UTC-3)
        status: "Cerrado",
        sistema: "Off-Grid",
        techo: "losa-cemento",
        ubicacion: {
          comuna: "Vitacura",
          address: "Av. Vitacura 6000",
          utility: "CGE",
        },
        contacto: {
          nombre: "Diego Pérez",
          telefono: "+56944445555",
          email: "diego@ejemplo.cl",
        },
      },
      {
        id: "PNL-INVALID-DATE",
        createdAt: "fecha-corrupta",
        status: "Nuevo",
        sistema: "On-Grid",
        techo: "zinc",
        ubicacion: {
          comuna: "Ñuñoa",
          address: "Irarrázaval 1000",
          utility: "Enel",
        },
        contacto: {
          nombre: "Elena Soto",
          telefono: "+56955556666",
          email: "elena@ejemplo.cl",
        },
      },
    ]);
  }

  it("filtra por mes y año en America/Santiago, genera filename YYYY-MM y registra auditoría con período", async () => {
    await loginThroughApi(DEFAULT_DEV_ADMIN_EMAIL, DEFAULT_DEV_ADMIN_PASSWORD);
    await seedPeriodQuotes();

    const res = await quoteExportRoute.GET(
      new Request(
        "http://localhost/api/admin/cotizaciones/export?year=2026&month=4"
      )
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-type")).toBe("text/csv; charset=utf-8");
    expect(res.headers.get("content-disposition")).toBe(
      'attachment; filename="panelios-cotizaciones-2026-04.csv"'
    );
    expect(res.headers.get("cache-control")).toContain("no-store");

    const csvText = await res.text();
    expect(csvText).toContain("PNL-APR-1");
    expect(csvText).toContain("PNL-APR-UTC-EDGE");
    expect(csvText).not.toContain("PNL-MAY-1");
    expect(csvText).not.toContain("PNL-2025-DEC");
    expect(csvText).not.toContain("PNL-INVALID-DATE");

    const audit = await readAuditEntries();
    expect(
      audit.some(
        (e) => e.action === "Exportó 2 cotizaciones en CSV (Abril 2026)"
      )
    ).toBe(true);
  });

  it("filtra por año completo, genera filename YYYY y registra auditoría con Año YYYY", async () => {
    await loginThroughApi(DEFAULT_DEV_ADMIN_EMAIL, DEFAULT_DEV_ADMIN_PASSWORD);
    await seedPeriodQuotes();

    const res = await quoteExportRoute.GET(
      new Request("http://localhost/api/admin/cotizaciones/export?year=2026")
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toBe(
      'attachment; filename="panelios-cotizaciones-2026.csv"'
    );

    const csvText = await res.text();
    expect(csvText).toContain("PNL-APR-1");
    expect(csvText).toContain("PNL-APR-UTC-EDGE");
    expect(csvText).toContain("PNL-MAY-1");
    expect(csvText).not.toContain("PNL-2025-DEC");
    expect(csvText).not.toContain("PNL-INVALID-DATE");

    const audit = await readAuditEntries();
    expect(
      audit.some(
        (e) => e.action === "Exportó 3 cotizaciones en CSV (Año 2026)"
      )
    ).toBe(true);
  });

  it("trata ausencia de params y ?year=&month= vacíos como histórico completo (RNF-5)", async () => {
    await loginThroughApi(DEFAULT_DEV_ADMIN_EMAIL, DEFAULT_DEV_ADMIN_PASSWORD);
    await seedPeriodQuotes();

    const urls = [
      "http://localhost/api/admin/cotizaciones/export",
      "http://localhost/api/admin/cotizaciones/export?year=&month=",
    ];

    for (const url of urls) {
      const res = await quoteExportRoute.GET(new Request(url));
      expect(res.status).toBe(200);
      expect(res.headers.get("content-disposition")).toMatch(
        /^attachment; filename="panelios-cotizaciones-\d{4}-\d{2}-\d{2}\.csv"$/
      );
      const csvText = await res.text();
      expect(csvText).toContain("PNL-APR-1");
      expect(csvText).toContain("PNL-2025-DEC");
      expect(csvText).toContain("PNL-INVALID-DATE");
    }

    const audit = await readAuditEntries();
    const csvAudits = audit.filter(
      (e) => e.action === "Exportó 5 cotizaciones en CSV"
    );
    expect(csvAudits.length).toBe(2);
  });

  it("aplica intersección de período con filtros de tabla (system y q) manteniendo filename y auditoría (CL-8)", async () => {
    await loginThroughApi(DEFAULT_DEV_ADMIN_EMAIL, DEFAULT_DEV_ADMIN_PASSWORD);
    await seedPeriodQuotes();

    const res = await quoteExportRoute.GET(
      new Request(
        "http://localhost/api/admin/cotizaciones/export?year=2026&month=4&system=H%C3%ADbrido&q=Las%20Condes"
      )
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("content-disposition")).toBe(
      'attachment; filename="panelios-cotizaciones-2026-04.csv"'
    );

    const csvText = await res.text();
    expect(csvText).toContain("PNL-APR-1");
    expect(csvText).not.toContain("PNL-APR-UTC-EDGE");
    expect(csvText).not.toContain("PNL-MAY-1");

    const audit = await readAuditEntries();
    expect(
      audit.some(
        (e) => e.action === "Exportó 1 cotización en CSV (Abril 2026)"
      )
    ).toBe(true);
  });

  it("responde 400 ante year/month inválidos o month sin year sin generar archivo ni auditoría (CL-7)", async () => {
    await loginThroughApi(DEFAULT_DEV_ADMIN_EMAIL, DEFAULT_DEV_ADMIN_PASSWORD);
    await seedPeriodQuotes();

    const invalidUrls = [
      "http://localhost/api/admin/cotizaciones/export?year=abc",
      "http://localhost/api/admin/cotizaciones/export?year=1999",
      "http://localhost/api/admin/cotizaciones/export?year=2026&month=13",
      "http://localhost/api/admin/cotizaciones/export?year=2026&month=0",
      "http://localhost/api/admin/cotizaciones/export?month=4",
      "http://localhost/api/admin/cotizaciones/export?year=&month=4",
    ];

    for (const url of invalidUrls) {
      const res = await quoteExportRoute.GET(new Request(url));
      expect(res.status).toBe(400);
      expect(res.headers.get("cache-control")).toContain("no-store");
      const body = await res.json();
      expect(body.ok).toBe(false);
      expect(typeof body.error).toBe("string");
      expect(body.error.length).toBeGreaterThan(0);
    }

    const audit = await readAuditEntries();
    expect(audit.some((e) => /csv/i.test(e.action))).toBe(false);
  });

  it("responde 409 cuando el período válido no contiene cotizaciones sin registrar auditoría (CL-3)", async () => {
    await loginThroughApi(DEFAULT_DEV_ADMIN_EMAIL, DEFAULT_DEV_ADMIN_PASSWORD);
    await seedPeriodQuotes();

    const res = await quoteExportRoute.GET(
      new Request(
        "http://localhost/api/admin/cotizaciones/export?year=2026&month=8"
      )
    );
    expect(res.status).toBe(409);
    expect(res.headers.get("cache-control")).toContain("no-store");
    const body = await res.json();
    expect(body.ok).toBe(false);
    expect(body.error).toBe(
      "No hay cotizaciones para exportar con los filtros actuales"
    );

    const audit = await readAuditEntries();
    expect(audit.some((e) => /csv/i.test(e.action))).toBe(false);
  });
});

describe("Gestión de cuentas por Super Admin (RF-23, RF-24, RF-25, CL-5, CL-9)", () => {
  it("crea, valida duplicados/roles, suspende/reactiva, revoca invalidando sesiones y protege titular/propia", async () => {
    const superLogin = await loginThroughApi(
      DEFAULT_DEV_SUPERADMIN_EMAIL,
      DEFAULT_DEV_SUPERADMIN_PASSWORD
    );
    expect(superLogin.res.status).toBe(200);
    const superUser = (await superLogin.res.json()).user;

    // Listar cuentas sanitizadas
    const listRes = await accountsRoute.GET();
    expect(listRes.status).toBe(200);
    const listText = await listRes.text();
    expect(listText).not.toContain("passwordHash");
    expect(listText).not.toContain("salt");

    // Rol inválido ("Solo Lectura") -> 400
    const badRole = await accountsRoute.POST(
      jsonRequest("http://localhost/api/admin/accounts", "POST", {
        name: "Test",
        email: "lectura@panelios.cl",
        password: "Password2026!",
        role: "Solo Lectura",
      })
    );
    expect(badRole.status).toBe(400);

    // Contraseña < 8 -> 400
    const shortPwd = await accountsRoute.POST(
      jsonRequest("http://localhost/api/admin/accounts", "POST", {
        name: "Test",
        email: "corta@panelios.cl",
        password: "1234567",
        role: "Admin",
      })
    );
    expect(shortPwd.status).toBe(400);

    // Crear cuenta Admin válida -> 201
    const createRes = await accountsRoute.POST(
      jsonRequest("http://localhost/api/admin/accounts", "POST", {
        name: "Camila Vega",
        email: "camila@panelios.cl",
        password: "CamilaPassword2026!",
        role: "Admin",
      })
    );
    expect(createRes.status).toBe(201);
    const createdBody = await createRes.json();
    expect(createdBody.ok).toBe(true);
    expect(createdBody.account.email).toBe("camila@panelios.cl");
    expect(JSON.stringify(createdBody)).not.toContain("passwordHash");

    // Correo duplicado (case-insensitive) -> 409
    const dupRes = await accountsRoute.POST(
      jsonRequest("http://localhost/api/admin/accounts", "POST", {
        name: "Camila Duplicada",
        email: "CAMILA@panelios.cl",
        password: "OtraPassword2026!",
        role: "Admin",
      })
    );
    expect(dupRes.status).toBe(409);

    // Protección: no puede suspender ni revocar la cuenta titular / propia
    const selfSuspend = await accountByIdRoute.PATCH(
      jsonRequest(
        `http://localhost/api/admin/accounts/${superUser.id}`,
        "PATCH",
        { status: "Suspendido" }
      ),
      { params: Promise.resolve({ id: superUser.id }) }
    );
    expect(selfSuspend.status).toBe(403);

    const selfRevoke = await accountByIdRoute.DELETE(
      new Request(`http://localhost/api/admin/accounts/${superUser.id}`, {
        method: "DELETE",
      }),
      { params: Promise.resolve({ id: superUser.id }) }
    );
    expect(selfRevoke.status).toBe(403);

    // Camila inicia sesión (simulando otro navegador)
    const camilaAuth = await authenticateWithCredentials({
      email: "camila@panelios.cl",
      password: "CamilaPassword2026!",
    });
    expect(camilaAuth.ok).toBe(true);
    if (!camilaAuth.ok) return;

    // Super Admin suspende a Camila -> 200 e invalida sesión de Camila inmediatamente (CL-9)
    const suspendCamila = await accountByIdRoute.PATCH(
      jsonRequest(
        `http://localhost/api/admin/accounts/${createdBody.account.id}`,
        "PATCH",
        { status: "Suspendido" }
      ),
      { params: Promise.resolve({ id: createdBody.account.id }) }
    );
    expect(suspendCamila.status).toBe(200);
    expect((await suspendCamila.json()).account.status).toBe("Suspendido");

    // Verificar que la sesión abierta de Camila es rechazada inmediatamente en /me
    const savedSuperToken = cookieJar.get(ADMIN_SESSION_COOKIE_NAME)!;
    cookieJar.set(ADMIN_SESSION_COOKIE_NAME, camilaAuth.token);
    expect((await meRoute.GET()).status).toBe(401);
    cookieJar.set(ADMIN_SESSION_COOKIE_NAME, savedSuperToken);

    // Super Admin reactiva a Camila -> 200
    const reactivateCamila = await accountByIdRoute.PATCH(
      jsonRequest(
        `http://localhost/api/admin/accounts/${createdBody.account.id}`,
        "PATCH",
        { status: "Activo" }
      ),
      { params: Promise.resolve({ id: createdBody.account.id }) }
    );
    expect(reactivateCamila.status).toBe(200);
    expect((await reactivateCamila.json()).account.status).toBe("Activo");

    // Super Admin revoca a Camila -> 200 y correo queda liberado
    const revokeCamila = await accountByIdRoute.DELETE(
      new Request(
        `http://localhost/api/admin/accounts/${createdBody.account.id}`,
        { method: "DELETE" }
      ),
      { params: Promise.resolve({ id: createdBody.account.id }) }
    );
    expect(revokeCamila.status).toBe(200);

    const recreateCamila = await accountsRoute.POST(
      jsonRequest("http://localhost/api/admin/accounts", "POST", {
        name: "Camila Nueva",
        email: "camila@panelios.cl",
        password: "NuevaPassword2026!",
        role: "Super Admin",
      })
    );
    expect(recreateCamila.status).toBe(201);

    // Crear segundo Super Admin y verificar que tampoco puede suspender/revocar al titular
    const camila2 = await authenticateWithCredentials({
      email: "camila@panelios.cl",
      password: "NuevaPassword2026!",
    });
    expect(camila2.ok).toBe(true);
    if (!camila2.ok) return;
    cookieJar.set(ADMIN_SESSION_COOKIE_NAME, camila2.token);

    const suspendOwnerByOther = await accountByIdRoute.PATCH(
      jsonRequest(
        `http://localhost/api/admin/accounts/${superUser.id}`,
        "PATCH",
        { status: "Suspendido" }
      ),
      { params: Promise.resolve({ id: superUser.id }) }
    );
    expect(suspendOwnerByOther.status).toBe(403);
  });
});

describe("Configuración pública/admin, Auditoría y Respaldo JSON sin secretos (RF-26..RF-31, RNF-2, CL-5)", () => {
  it("GET /api/platform-config es público sin caché y expone solo pricing, tariffs y switches", async () => {
    const res = await publicPlatformConfigRoute.GET();
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toContain("no-store");

    const data = await res.json();
    expect(data.pricing).toEqual(DEFAULT_PLATFORM_CONFIG.pricing);
    expect(data.tariffs).toEqual(DEFAULT_PLATFORM_CONFIG.tariffs);
    expect(data.switches).toEqual(DEFAULT_PLATFORM_CONFIG.switches);
    expect(data.accounts).toBeUndefined();
    expect(data.quotes).toBeUndefined();
    expect(data.audit).toBeUndefined();
  });

  it("Super Admin actualiza precios/tarifas, rechaza inválidos, restaura defaults, conmuta switches y descarga respaldo JSON libre de secretos", async () => {
    await loginThroughApi(
      DEFAULT_DEV_SUPERADMIN_EMAIL,
      DEFAULT_DEV_SUPERADMIN_PASSWORD
    );

    // Intento inválido (precio <= 0 / injectRate < 0) -> 400 y conserva config intacta
    const invalidPut = await adminPlatformConfigRoute.PUT(
      jsonRequest("http://localhost/api/admin/platform-config", "PUT", {
        pricing: {
          ...DEFAULT_PLATFORM_CONFIG.pricing,
          onGridPricePerKwp: 0,
        },
        tariffs: {
          ...DEFAULT_PLATFORM_CONFIG.tariffs,
          Enel: { ...DEFAULT_PLATFORM_CONFIG.tariffs.Enel, injectRate: -10 },
        },
      })
    );
    expect(invalidPut.status).toBe(400);
    expect((await readPlatformConfig()).pricing.onGridPricePerKwp).toBe(
      DEFAULT_PLATFORM_CONFIG.pricing.onGridPricePerKwp
    );

    // Actualización válida de precios y tarifas
    const validPut = await adminPlatformConfigRoute.PUT(
      jsonRequest("http://localhost/api/admin/platform-config", "PUT", {
        pricing: {
          onGridPricePerKwp: 890000,
          hybridOffGridPricePerKwp: 960000,
          batteryPriceClp: 1450000,
          clpPerWatt: 18.2,
        },
        tariffs: {
          ...DEFAULT_PLATFORM_CONFIG.tariffs,
          Enel: {
            name: "Enel Distribución",
            buyRate: 260.5,
            injectRate: 120.0,
          },
        },
      })
    );
    expect(validPut.status).toBe(200);
    const updatedCfg = (await validPut.json()).config;
    expect(updatedCfg.pricing.onGridPricePerKwp).toBe(890000);
    expect(updatedCfg.tariffs.Enel.buyRate).toBe(260.5);

    // Conmutar switches
    const switchPut = await adminPlatformConfigRoute.PUT(
      jsonRequest("http://localhost/api/admin/platform-config", "PUT", {
        switches: {
          showPricesToClient: false,
          maintenanceMode: true,
        },
      })
    );
    expect(switchPut.status).toBe(200);

    // Verificar reflejo inmediato en GET público
    const publicRes = await publicPlatformConfigRoute.GET();
    const publicData = await publicRes.json();
    expect(publicData.pricing.onGridPricePerKwp).toBe(890000);
    expect(publicData.switches.showPricesToClient).toBe(false);
    expect(publicData.switches.maintenanceMode).toBe(true);

    // Restaurar valores por defecto (restaura pricing + tariffs, conserva switches)
    const restorePut = await adminPlatformConfigRoute.PUT(
      jsonRequest("http://localhost/api/admin/platform-config", "PUT", {
        action: "restore-defaults",
      })
    );
    expect(restorePut.status).toBe(200);
    const restoredCfg = (await restorePut.json()).config;
    expect(restoredCfg.pricing).toEqual(DEFAULT_PLATFORM_CONFIG.pricing);
    expect(restoredCfg.tariffs).toEqual(DEFAULT_PLATFORM_CONFIG.tariffs);
    expect(restoredCfg.switches.maintenanceMode).toBe(true);

    // Sembrar una cotización y crear cuenta extra para probar respaldo JSON
    await writeRawQuotes([
      { id: "PNL-BACKUP-1", status: "Nuevo", createdAt: "2026-12-08T08:00:00Z" },
    ]);
    const superAuth = await authenticateWithCredentials({
      email: DEFAULT_DEV_SUPERADMIN_EMAIL,
      password: DEFAULT_DEV_SUPERADMIN_PASSWORD,
    });
    expect(superAuth.ok).toBe(true);
    if (superAuth.ok) {
      await createAdminAccount(
        {
          name: "Auditor Test",
          email: "auditor@panelios.cl",
          password: "SuperSecretPassword2026!",
          role: "Admin",
        },
        superAuth.user
      );
    }

    // Descargar respaldo JSON
    const backupRes = await backupRoute.GET();
    expect(backupRes.status).toBe(200);
    expect(backupRes.headers.get("content-type")).toBe(
      "application/json; charset=utf-8"
    );
    expect(backupRes.headers.get("content-disposition")).toMatch(
      /attachment; filename="panelios-respaldo-\d{4}-\d{2}-\d{2}-\d{4}\.json"/
    );
    expect(backupRes.headers.get("cache-control")).toContain("no-store");

    const backupText = await backupRes.text();
    // Absolutamente libre de contraseñas, hashes o salts (RF-30, RNF-2)
    expect(backupText).not.toContain("passwordHash");
    expect(backupText).not.toContain('"salt"');
    expect(backupText).not.toContain("SuperSecretPassword2026!");
    expect(backupText).not.toContain(DEFAULT_DEV_SUPERADMIN_PASSWORD);
    expect(backupText).not.toContain(DEFAULT_DEV_ADMIN_PASSWORD);

    const backupJson = JSON.parse(backupText);
    expect(backupJson.exportedAt).toBeTruthy();
    expect(backupJson.config.pricing).toEqual(DEFAULT_PLATFORM_CONFIG.pricing);
    expect(backupJson.accounts.length).toBeGreaterThanOrEqual(3);
    expect(backupJson.quotes).toHaveLength(1);
    expect(Array.isArray(backupJson.audit)).toBe(true);

    // GET /api/admin/audit retorna eventos en orden cronológico inverso incluyendo la descarga del respaldo
    const auditRes = await auditRoute.GET();
    expect(auditRes.status).toBe(200);
    const auditBody = await auditRes.json();
    expect(auditBody.total).toBe(auditBody.entries.length);
    expect(auditBody.entries.length).toBeGreaterThanOrEqual(5);
    expect(
      auditBody.entries.some((e: { action: string }) =>
        /respaldo json/i.test(e.action)
      )
    ).toBe(true);
    expect(
      auditBody.entries.some((e: { action: string }) =>
        /restauró/i.test(e.action)
      )
    ).toBe(true);
  });
});
