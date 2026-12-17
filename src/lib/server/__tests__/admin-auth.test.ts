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
import {
  DEFAULT_PLATFORM_CONFIG,
  createDefaultPlatformConfig,
} from "@/lib/admin-config-logic";
import {
  appendAuditEntry,
  readAuditEntries,
  readPlatformConfig,
  readRawQuotes,
  readSessions,
  readStoredAccounts,
  resolveDataDir,
  writePlatformConfig,
  writeRawQuotes,
} from "@/lib/server/admin-storage";
import {
  ADMIN_SESSION_COOKIE_NAME,
  DEFAULT_DEV_ADMIN_EMAIL,
  DEFAULT_DEV_ADMIN_PASSWORD,
  DEFAULT_DEV_SUPERADMIN_EMAIL,
  DEFAULT_DEV_SUPERADMIN_PASSWORD,
  authenticateWithCredentials,
  buildSessionCookieOptions,
  createAdminAccount,
  destroyCurrentSession,
  ensureInitialAccounts,
  getCurrentAdminSession,
  hashPassword,
  invalidateSessionToken,
  invalidateSessionsForAccount,
  listPublicAccounts,
  requireAdminSession,
  revokeAdminAccount,
  updateAdminAccountStatus,
  verifyPassword,
  verifySessionToken,
} from "@/lib/server/admin-auth";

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

beforeEach(async () => {
  cookieJar.clear();
  tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "panelios-admin-test-"));
});

afterEach(async () => {
  if (tempDir) {
    await fs.rm(tempDir, { recursive: true, force: true });
    tempDir = "";
  }
});

describe("admin-storage — persistencia atómica aislada y auditoría >= 200 (RF-31, RNF-5)", () => {
  it("resuelve el directorio de datos inyectado o PANELIOS_DATA_DIR sin tocar data/ del repositorio", () => {
    expect(resolveDataDir(tempDir)).toBe(path.resolve(tempDir));

    const prev = process.env.PANELIOS_DATA_DIR;
    try {
      process.env.PANELIOS_DATA_DIR = tempDir;
      expect(resolveDataDir()).toBe(path.resolve(tempDir));
    } finally {
      if (prev === undefined) {
        delete process.env.PANELIOS_DATA_DIR;
      } else {
        process.env.PANELIOS_DATA_DIR = prev;
      }
    }
  });

  it("escribe y lee atómicamente cotizaciones y configuración sin dejar archivos .tmp huérfanos", async () => {
    const sampleQuotes = [
      { id: "PNL-1001", status: "Nuevo", nombre: "Cliente Prueba" },
    ];
    await writeRawQuotes(sampleQuotes, { dataDir: tempDir });
    expect(await readRawQuotes({ dataDir: tempDir })).toEqual(sampleQuotes);

    expect(await readPlatformConfig({ dataDir: tempDir })).toEqual(
      DEFAULT_PLATFORM_CONFIG
    );

    const customConfig = createDefaultPlatformConfig();
    customConfig.pricing.onGridPricePerKwp = 899000;
    customConfig.switches.maintenanceMode = true;
    await writePlatformConfig(customConfig, { dataDir: tempDir });

    const reloaded = await readPlatformConfig({ dataDir: tempDir });
    expect(reloaded.pricing.onGridPricePerKwp).toBe(899000);
    expect(reloaded.switches.maintenanceMode).toBe(true);

    const files = await fs.readdir(tempDir);
    expect(files.filter((f) => f.endsWith(".tmp"))).toEqual([]);
  });

  it("appendAuditEntry conserva orden cronológico inverso y al menos 200 eventos", async () => {
    const baseTime = Date.UTC(2026, 11, 8, 8, 0, 0);
    for (let i = 0; i < 215; i++) {
      await appendAuditEntry(
        { id: "acc-1", name: "Super Admin", role: "Super Admin" },
        `Acción #${i}`,
        new Date(baseTime + i * 1000),
        { dataDir: tempDir }
      );
    }

    const entries = await readAuditEntries({ dataDir: tempDir });
    expect(entries.length).toBeGreaterThanOrEqual(200);
    expect(entries).toHaveLength(215);
    expect(entries[0].action).toBe("Acción #214");
    expect(entries[entries.length - 1].action).toBe("Acción #0");
  });
});

describe("admin-auth — hashing scrypt + timingSafeEqual (RNF-2)", () => {
  it("genera hashes distintos por salt aleatorio y valida contraseñas con timingSafeEqual", () => {
    const h1 = hashPassword("MiClaveSegura2026!");
    const h2 = hashPassword("MiClaveSegura2026!");

    expect(h1.salt).toHaveLength(32); // 16 bytes hex
    expect(h1.passwordHash).toHaveLength(128); // 64 bytes hex
    expect(h1.salt).not.toBe(h2.salt);
    expect(h1.passwordHash).not.toBe(h2.passwordHash);

    expect(verifyPassword("MiClaveSegura2026!", h1.salt, h1.passwordHash)).toBe(
      true
    );
    expect(verifyPassword("MiClaveSegura2026!", h2.salt, h2.passwordHash)).toBe(
      true
    );
    expect(verifyPassword("OtraClave2026!", h1.salt, h1.passwordHash)).toBe(
      false
    );
    expect(verifyPassword("", h1.salt, h1.passwordHash)).toBe(false);
    expect(verifyPassword("MiClaveSegura2026!", h1.salt, "not-valid-hex")).toBe(
      false
    );
  });
});

describe("admin-auth — arranque dev/test y bloqueo fail-closed en producción (RF-8)", () => {
  it("inicializa cuentas base Super Admin titular y Admin en desarrollo/pruebas sin variables de entorno", async () => {
    const devEnv = { NODE_ENV: "test" } as NodeJS.ProcessEnv;
    const seeded = await ensureInitialAccounts({ dataDir: tempDir, env: devEnv });
    expect(seeded.configured).toBe(true);

    const publicAccounts = await listPublicAccounts({
      dataDir: tempDir,
      env: devEnv,
    });
    expect(publicAccounts).toHaveLength(2);
    expect(publicAccounts.find((a) => a.isOwner)?.role).toBe("Super Admin");
    expect(publicAccounts.find((a) => a.isOwner)?.email).toBe(
      DEFAULT_DEV_SUPERADMIN_EMAIL
    );
    expect(publicAccounts.find((a) => a.role === "Admin")?.email).toBe(
      DEFAULT_DEV_ADMIN_EMAIL
    );

    // Sanitización: sin hashes ni salts
    expect(JSON.stringify(publicAccounts)).not.toContain("passwordHash");
    expect(JSON.stringify(publicAccounts)).not.toContain("salt");
  });

  it("bloquea fail-closed en producción cuando faltan credenciales configuradas o contraseña vacía", async () => {
    const prodEmptyEnv = { NODE_ENV: "production" } as NodeJS.ProcessEnv;

    const check = await ensureInitialAccounts({
      dataDir: tempDir,
      env: prodEmptyEnv,
    });
    expect(check.configured).toBe(false);

    const loginAttempt = await authenticateWithCredentials(
      {
        email: DEFAULT_DEV_SUPERADMIN_EMAIL,
        password: DEFAULT_DEV_SUPERADMIN_PASSWORD,
      },
      { dataDir: tempDir, env: prodEmptyEnv }
    );
    expect(loginAttempt.ok).toBe(false);
    if (!loginAttempt.ok) {
      expect(loginAttempt.status).toBe(503);
      expect(loginAttempt.error).toBe(PRODUCTION_UNCONFIGURED_ERROR);
    }

    // Nunca sembró cuentas dev en disco
    expect(await readStoredAccounts({ dataDir: tempDir })).toBeNull();

    // Contraseña vacía en producción también bloquea fail-closed
    const prodBlankPwd = {
      NODE_ENV: "production",
      PANELIOS_SUPERADMIN_EMAIL: "titular@panelios.cl",
      PANELIOS_SUPERADMIN_PASSWORD: "   ",
    } as NodeJS.ProcessEnv;
    const blankCheck = await ensureInitialAccounts({
      dataDir: tempDir,
      env: prodBlankPwd,
    });
    expect(blankCheck.configured).toBe(false);
  });

  it("permite arranque en producción cuando las credenciales de entorno están configuradas", async () => {
    const prodEnv = {
      NODE_ENV: "production",
      PANELIOS_SUPERADMIN_EMAIL: "director@panelios.cl",
      PANELIOS_SUPERADMIN_PASSWORD: "ProdSecretPassword2026!",
      PANELIOS_SUPERADMIN_NAME: "Director Panelios",
      PANELIOS_ADMIN_EMAIL: "ventas@panelios.cl",
      PANELIOS_ADMIN_PASSWORD: "VentasSecretPassword2026!",
    } as NodeJS.ProcessEnv;

    const login = await authenticateWithCredentials(
      {
        email: "director@panelios.cl",
        password: "ProdSecretPassword2026!",
      },
      {
        dataDir: tempDir,
        env: prodEnv,
        now: new Date("2026-12-08T10:00:00.000Z"),
      }
    );

    expect(login.ok).toBe(true);
    if (login.ok) {
      expect(login.user.role).toBe("Super Admin");
      expect(login.user.isOwner).toBe(true);
      expect(login.user.email).toBe("director@panelios.cl");
    }
  });
});

describe("admin-auth — login sin enumeración, expiración 8h e invalidación inmediata (RF-9..RF-12, RF-25, CL-9)", () => {
  const testEnv = { NODE_ENV: "test" } as NodeJS.ProcessEnv;

  it("retorna mensaje genérico exacto para correo inexistente o contraseña incorrecta y registra auditoría en login/logout", async () => {
    const t0 = new Date("2026-12-08T09:00:00.000Z");

    const badUser = await authenticateWithCredentials(
      { email: "noexiste@panelios.cl", password: "cualquiera" },
      { dataDir: tempDir, env: testEnv, now: t0 }
    );
    expect(badUser).toEqual({
      ok: false,
      status: 401,
      error: GENERIC_LOGIN_ERROR,
    });

    const badPass = await authenticateWithCredentials(
      { email: DEFAULT_DEV_ADMIN_EMAIL, password: "wrong-password" },
      { dataDir: tempDir, env: testEnv, now: t0 }
    );
    expect(badPass).toEqual({
      ok: false,
      status: 401,
      error: GENERIC_LOGIN_ERROR,
    });

    const okLogin = await authenticateWithCredentials(
      {
        email: DEFAULT_DEV_ADMIN_EMAIL,
        password: DEFAULT_DEV_ADMIN_PASSWORD,
      },
      { dataDir: tempDir, env: testEnv, now: t0 }
    );
    expect(okLogin.ok).toBe(true);
    if (!okLogin.ok) return;

    // Logout invalida el token inmediatamente y registra auditoría
    const tLogout = new Date("2026-12-08T09:30:00.000Z");
    await invalidateSessionToken(okLogin.token, {
      dataDir: tempDir,
      env: testEnv,
      now: tLogout,
    });

    const afterLogout = await verifySessionToken(okLogin.token, {
      dataDir: tempDir,
      env: testEnv,
      now: new Date("2026-12-08T09:31:00.000Z"),
    });
    expect(afterLogout).toBeNull();

    const audit = await readAuditEntries({ dataDir: tempDir });
    expect(audit.some((e) => /cerró sesión/i.test(e.action))).toBe(true);
    expect(audit.some((e) => /inició sesión/i.test(e.action))).toBe(true);
  });

  it("expira sesión automáticamente tras 8 horas de inactividad con now inyectable y renueva ventana al tener actividad", async () => {
    const t0 = new Date("2026-12-08T08:00:00.000Z");
    const login = await authenticateWithCredentials(
      {
        email: DEFAULT_DEV_SUPERADMIN_EMAIL,
        password: DEFAULT_DEV_SUPERADMIN_PASSWORD,
      },
      { dataDir: tempDir, env: testEnv, now: t0 }
    );
    expect(login.ok).toBe(true);
    if (!login.ok) return;

    // 7h59m después: sigue válida y actualiza lastActivityAt a 15:59
    const at7h59 = new Date("2026-12-08T15:59:00.000Z");
    const active = await verifySessionToken(login.token, {
      dataDir: tempDir,
      env: testEnv,
      now: at7h59,
    });
    expect(active?.email).toBe(DEFAULT_DEV_SUPERADMIN_EMAIL);

    // 4h después de la última actividad (19:59): sigue válida por ventana deslizante
    const at19h59 = new Date("2026-12-08T19:59:00.000Z");
    const stillActive = await verifySessionToken(login.token, {
      dataDir: tempDir,
      env: testEnv,
      now: at19h59,
    });
    expect(stillActive?.email).toBe(DEFAULT_DEV_SUPERADMIN_EMAIL);

    // 8h01m después de la última actividad (04:00 del día siguiente): expira y se purga
    const expiredAt = new Date("2026-12-09T04:00:00.000Z");
    const expired = await verifySessionToken(login.token, {
      dataDir: tempDir,
      env: testEnv,
      now: expiredAt,
    });
    expect(expired).toBeNull();
    expect(await readSessions({ dataDir: tempDir })).toHaveLength(0);
  });

  it("invalida inmediatamente la sesión abierta al suspender la cuenta y muestra aviso suspendido solo ante coincidencia exacta (RF-11, CL-9)", async () => {
    const t0 = new Date("2026-12-08T10:00:00.000Z");
    const superLogin = await authenticateWithCredentials(
      {
        email: DEFAULT_DEV_SUPERADMIN_EMAIL,
        password: DEFAULT_DEV_SUPERADMIN_PASSWORD,
      },
      { dataDir: tempDir, env: testEnv, now: t0 }
    );
    const adminLogin = await authenticateWithCredentials(
      {
        email: DEFAULT_DEV_ADMIN_EMAIL,
        password: DEFAULT_DEV_ADMIN_PASSWORD,
      },
      { dataDir: tempDir, env: testEnv, now: t0 }
    );
    expect(superLogin.ok && adminLogin.ok).toBe(true);
    if (!superLogin.ok || !adminLogin.ok) return;

    // Suspender la cuenta Admin mientras tiene sesión abierta
    const suspendResult = await updateAdminAccountStatus(
      adminLogin.user.id,
      "Suspendido",
      superLogin.user,
      { dataDir: tempDir, env: testEnv, now: new Date("2026-12-08T10:05:00.000Z") }
    );
    expect(suspendResult.ok).toBe(true);

    // La sesión previa del Admin se invalida inmediatamente
    const verifiedAfterSuspend = await verifySessionToken(adminLogin.token, {
      dataDir: tempDir,
      env: testEnv,
      now: new Date("2026-12-08T10:06:00.000Z"),
    });
    expect(verifiedAfterSuspend).toBeNull();

    // Si intenta entrar con contraseña INCORRECTA, sigue recibiendo error genérico (sin revelar estado)
    const wrongPassSuspended = await authenticateWithCredentials(
      { email: DEFAULT_DEV_ADMIN_EMAIL, password: "wrong-password" },
      { dataDir: tempDir, env: testEnv, now: new Date("2026-12-08T10:07:00.000Z") }
    );
    expect(wrongPassSuspended).toEqual({
      ok: false,
      status: 401,
      error: GENERIC_LOGIN_ERROR,
    });

    // Si ingresa correo + contraseña EXACTOS de cuenta suspendida, recibe 403 con aviso claro
    const exactSuspended = await authenticateWithCredentials(
      {
        email: DEFAULT_DEV_ADMIN_EMAIL,
        password: DEFAULT_DEV_ADMIN_PASSWORD,
      },
      { dataDir: tempDir, env: testEnv, now: new Date("2026-12-08T10:08:00.000Z") }
    );
    expect(exactSuspended).toEqual({
      ok: false,
      status: 403,
      error: SUSPENDED_ACCOUNT_ERROR,
    });
  });

  it("crea, revoca (invalidando sesiones y liberando el correo) y protege cuenta titular/propia en servidor (RF-23, RF-24, RF-25, CL-9)", async () => {
    const t0 = new Date("2026-12-08T11:00:00.000Z");
    const superLogin = await authenticateWithCredentials(
      {
        email: DEFAULT_DEV_SUPERADMIN_EMAIL,
        password: DEFAULT_DEV_SUPERADMIN_PASSWORD,
      },
      { dataDir: tempDir, env: testEnv, now: t0 }
    );
    expect(superLogin.ok).toBe(true);
    if (!superLogin.ok) return;

    // Protección titular y propia
    const selfSuspend = await updateAdminAccountStatus(
      superLogin.user.id,
      "Suspendido",
      superLogin.user,
      { dataDir: tempDir, env: testEnv, now: t0 }
    );
    expect(selfSuspend.ok).toBe(false);

    const selfRevoke = await revokeAdminAccount(
      superLogin.user.id,
      superLogin.user,
      { dataDir: tempDir, env: testEnv, now: t0 }
    );
    expect(selfRevoke.ok).toBe(false);

    // Crear nueva cuenta Admin
    const created = await createAdminAccount(
      {
        name: "Felipe Morales",
        email: "felipe@panelios.cl",
        password: "FelipePassword2026!",
        role: "Admin",
      },
      superLogin.user,
      { dataDir: tempDir, env: testEnv, now: t0 }
    );
    expect(created.ok).toBe(true);
    if (!created.ok) return;

    // Iniciar sesión con Felipe
    const felipeLogin = await authenticateWithCredentials(
      { email: "felipe@panelios.cl", password: "FelipePassword2026!" },
      { dataDir: tempDir, env: testEnv, now: new Date("2026-12-08T11:05:00.000Z") }
    );
    expect(felipeLogin.ok).toBe(true);
    if (!felipeLogin.ok) return;

    // Revocar a Felipe
    const revoked = await revokeAdminAccount(
      created.account.id,
      superLogin.user,
      { dataDir: tempDir, env: testEnv, now: new Date("2026-12-08T11:10:00.000Z") }
    );
    expect(revoked.ok).toBe(true);

    // Su sesión abierta se invalida inmediatamente
    const felipeSession = await verifySessionToken(felipeLogin.token, {
      dataDir: tempDir,
      env: testEnv,
      now: new Date("2026-12-08T11:11:00.000Z"),
    });
    expect(felipeSession).toBeNull();

    // Su correo queda liberado para un alta futura (RF-24)
    const recreated = await createAdminAccount(
      {
        name: "Felipe Reingreso",
        email: "FELIPE@panelios.cl",
        password: "NuevaClave2026!",
        role: "Admin",
      },
      superLogin.user,
      { dataDir: tempDir, env: testEnv, now: new Date("2026-12-08T11:15:00.000Z") }
    );
    expect(recreated.ok).toBe(true);
  });

  it("integra getCurrentAdminSession, requireAdminSession (401/403) y destroyCurrentSession con cookie HttpOnly (RF-3, RF-4, RF-5, RF-12)", async () => {
    const t0 = new Date("2026-12-08T12:00:00.000Z");

    // Sin cookie -> 401
    expect(
      await getCurrentAdminSession(t0, { dataDir: tempDir, env: testEnv })
    ).toBeNull();
    const unauth = await requireAdminSession(undefined, t0, {
      dataDir: tempDir,
      env: testEnv,
    });
    expect(unauth.ok).toBe(false);
    if (!unauth.ok) expect(unauth.status).toBe(401);

    // Con cookie de Admin -> ok en Admin, 403 en Super Admin
    const adminLogin = await authenticateWithCredentials(
      {
        email: DEFAULT_DEV_ADMIN_EMAIL,
        password: DEFAULT_DEV_ADMIN_PASSWORD,
      },
      { dataDir: tempDir, env: testEnv, now: t0 }
    );
    expect(adminLogin.ok).toBe(true);
    if (!adminLogin.ok) return;

    cookieJar.set(ADMIN_SESSION_COOKIE_NAME, adminLogin.token);

    const allowedAdmin = await requireAdminSession("Admin", t0, {
      dataDir: tempDir,
      env: testEnv,
    });
    expect(allowedAdmin.ok).toBe(true);

    const forbiddenSuper = await requireAdminSession("Super Admin", t0, {
      dataDir: tempDir,
      env: testEnv,
    });
    expect(forbiddenSuper.ok).toBe(false);
    if (!forbiddenSuper.ok) expect(forbiddenSuper.status).toBe(403);

    // destroyCurrentSession elimina cookie e invalida sesión en servidor
    await destroyCurrentSession(new Date("2026-12-08T12:15:00.000Z"), {
      dataDir: tempDir,
      env: testEnv,
    });
    expect(cookieJar.has(ADMIN_SESSION_COOKIE_NAME)).toBe(false);
    expect(
      await verifySessionToken(adminLogin.token, {
        dataDir: tempDir,
        env: testEnv,
        now: new Date("2026-12-08T12:16:00.000Z"),
      })
    ).toBeNull();

    // invalidateSessionsForAccount limpia sesiones múltiples de una misma cuenta
    const s1 = await authenticateWithCredentials(
      { email: DEFAULT_DEV_ADMIN_EMAIL, password: DEFAULT_DEV_ADMIN_PASSWORD },
      { dataDir: tempDir, env: testEnv, now: t0 }
    );
    const s2 = await authenticateWithCredentials(
      { email: DEFAULT_DEV_ADMIN_EMAIL, password: DEFAULT_DEV_ADMIN_PASSWORD },
      { dataDir: tempDir, env: testEnv, now: t0 }
    );
    expect(s1.ok && s2.ok).toBe(true);
    if (s1.ok && s2.ok) {
      const removed = await invalidateSessionsForAccount(s1.user.id, {
        dataDir: tempDir,
      });
      expect(removed).toBe(2);
    }

    // Verifica opciones de cookie HttpOnly y flag secure por entorno
    expect(buildSessionCookieOptions({ NODE_ENV: "development" })).toEqual({
      name: ADMIN_SESSION_COOKIE_NAME,
      httpOnly: true,
      sameSite: "lax",
      secure: false,
      path: "/",
      maxAge: 8 * 60 * 60,
    });
    expect(buildSessionCookieOptions({ NODE_ENV: "production" })).toEqual({
      name: ADMIN_SESSION_COOKIE_NAME,
      httpOnly: true,
      sameSite: "lax",
      secure: true,
      path: "/",
      maxAge: 8 * 60 * 60,
    });
  });
});
