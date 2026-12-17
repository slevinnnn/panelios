import { describe, expect, it } from "vitest";
import {
  AUDIT_MAX_ENTRIES,
  AUDIT_MIN_RETENTION,
  GENERIC_LOGIN_ERROR,
  MIN_ADMIN_PASSWORD_LENGTH,
  PRODUCTION_UNCONFIGURED_ERROR,
  SESSION_IDLE_TIMEOUT_MS,
  SESSION_IDLE_TIMEOUT_SECONDS,
  SUSPENDED_ACCOUNT_ERROR,
  canModifyAccountStatusOrRevoke,
  formatBackupFilename,
  getInitialsFromName,
  hasPermissionForRole,
  isSessionExpired,
  isValidAdminRole,
  isValidEmailFormat,
  normalizeEmail,
  sanitizeAccountForPublic,
  sanitizeAccountsForPublic,
  trimAuditEntries,
  validateLoginCredentialsInput,
  validateNewAccountInput,
  type StoredAdminAccount,
} from "@/lib/admin-auth-logic";
import type { AuditEntry, PublicAdminAccount } from "@/lib/admin-types";

function makeAccount(
  overrides: Partial<PublicAdminAccount> = {}
): PublicAdminAccount {
  return {
    id: "acc-1",
    name: "Ana Torres",
    email: "ana@panelios.cl",
    role: "Admin",
    status: "Activo",
    isOwner: false,
    createdAt: "2026-12-01T10:00:00.000Z",
    lastLoginAt: null,
    ...overrides,
  };
}

describe("admin-auth-logic — constantes y reglas de sesión (RF-9, RF-10, RF-11, RF-31)", () => {
  it("define timeout de inactividad exacto de 8 horas y retención de auditoría >= 200", () => {
    expect(SESSION_IDLE_TIMEOUT_MS).toBe(8 * 60 * 60 * 1000);
    expect(SESSION_IDLE_TIMEOUT_SECONDS).toBe(8 * 60 * 60);
    expect(MIN_ADMIN_PASSWORD_LENGTH).toBe(8);
    expect(AUDIT_MIN_RETENTION).toBe(200);
    expect(AUDIT_MAX_ENTRIES).toBeGreaterThanOrEqual(200);
    expect(GENERIC_LOGIN_ERROR).toBe("Correo o contraseña incorrectos");
    expect(SUSPENDED_ACCOUNT_ERROR).toMatch(/suspendida/i);
    expect(PRODUCTION_UNCONFIGURED_ERROR.length).toBeGreaterThan(0);
  });

  it("isSessionExpired evalúa 8 horas con now inyectable (7h59m válida, 8h00m válida, 8h01m expirada)", () => {
    const lastActivity = "2026-12-08T08:00:00.000Z";

    expect(
      isSessionExpired(lastActivity, new Date("2026-12-08T15:59:59.000Z"))
    ).toBe(false);
    expect(
      isSessionExpired(lastActivity, new Date("2026-12-08T16:00:00.000Z"))
    ).toBe(false);
    expect(
      isSessionExpired(lastActivity, new Date("2026-12-08T16:00:01.000Z"))
    ).toBe(true);
    expect(
      isSessionExpired(lastActivity, new Date("2026-12-08T16:01:00.000Z"))
    ).toBe(true);
  });

  it("isSessionExpired retorna true si la fecha de actividad o now son inválidos", () => {
    expect(isSessionExpired("", new Date("2026-12-08T10:00:00.000Z"))).toBe(
      true
    );
    expect(
      isSessionExpired("not-a-date", new Date("2026-12-08T10:00:00.000Z"))
    ).toBe(true);
    expect(
      isSessionExpired("2026-12-08T10:00:00.000Z", new Date("invalid"))
    ).toBe(true);
  });
});

describe("admin-auth-logic — normalización y validación de correos y login (RF-10)", () => {
  it("normaliza correos eliminando espacios y pasando a minúsculas", () => {
    expect(normalizeEmail("  Admin@Panelios.CL  ")).toBe("admin@panelios.cl");
    expect(normalizeEmail(null)).toBe("");
    expect(normalizeEmail(undefined)).toBe("");
    expect(normalizeEmail(123)).toBe("");
  });

  it("valida formato de correo electrónico correctamente", () => {
    expect(isValidEmailFormat("admin@panelios.cl")).toBe(true);
    expect(isValidEmailFormat("  nombre.apellido+tag@empresa.com  ")).toBe(true);
    expect(isValidEmailFormat("")).toBe(false);
    expect(isValidEmailFormat("sin-arroba.cl")).toBe(false);
    expect(isValidEmailFormat("usuario@dominio")).toBe(false);
    expect(isValidEmailFormat("con espacios@panelios.cl")).toBe(false);
    expect(isValidEmailFormat("@panelios.cl")).toBe(false);
  });

  it("validateLoginCredentialsInput valida campos vacíos y formato de correo", () => {
    const emptyBoth = validateLoginCredentialsInput({
      email: "",
      password: "",
    });
    expect(emptyBoth.valid).toBe(false);
    if (!emptyBoth.valid) {
      expect(emptyBoth.errors.email).toBeTruthy();
      expect(emptyBoth.errors.password).toBeTruthy();
    }

    const badEmail = validateLoginCredentialsInput({
      email: "no-valido",
      password: "secret",
    });
    expect(badEmail.valid).toBe(false);
    if (!badEmail.valid) {
      expect(badEmail.errors.email).toBeTruthy();
      expect(badEmail.errors.password).toBeUndefined();
    }

    const ok = validateLoginCredentialsInput({
      email: "  Admin@Panelios.CL ",
      password: "cualquier-password",
    });
    expect(ok.valid).toBe(true);
    if (ok.valid) {
      expect(ok.email).toBe("admin@panelios.cl");
      expect(ok.password).toBe("cualquier-password");
    }
  });
});

describe("admin-auth-logic — roles y validación de alta de cuentas (RF-5, RF-23, CL-5)", () => {
  it("reconoce estrictamente solo Admin y Super Admin (excluye Solo Lectura)", () => {
    expect(isValidAdminRole("Admin")).toBe(true);
    expect(isValidAdminRole("Super Admin")).toBe(true);
    expect(isValidAdminRole("Solo Lectura")).toBe(false);
    expect(isValidAdminRole("admin")).toBe(false);
    expect(isValidAdminRole("")).toBe(false);
    expect(isValidAdminRole(null)).toBe(false);
  });

  it("hasPermissionForRole permite Admin/Super Admin en vistas comerciales y solo Super Admin en operaciones de plataforma", () => {
    expect(hasPermissionForRole("Admin")).toBe(true);
    expect(hasPermissionForRole("Admin", "Admin")).toBe(true);
    expect(hasPermissionForRole("Admin", "Super Admin")).toBe(false);
    expect(hasPermissionForRole("Super Admin")).toBe(true);
    expect(hasPermissionForRole("Super Admin", "Admin")).toBe(true);
    expect(hasPermissionForRole("Super Admin", "Super Admin")).toBe(true);
  });

  it("validateNewAccountInput acepta altas válidas y normaliza nombre y correo", () => {
    const res = validateNewAccountInput(
      {
        name: "  Camila Rojas  ",
        email: "  Camila.Rojas@Panelios.CL ",
        password: "ClaveSegura2026!",
        role: "Admin",
      },
      ["superadmin@panelios.cl", "admin@panelios.cl"]
    );

    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(res.data).toEqual({
        name: "Camila Rojas",
        email: "camila.rojas@panelios.cl",
        password: "ClaveSegura2026!",
        role: "Admin",
      });
    }
  });

  it("rechaza correo duplicado sin importar mayúsculas/espacios, contraseñas < 8 caracteres, nombres vacíos y roles inválidos", () => {
    const duplicate = validateNewAccountInput(
      {
        name: "Duplicado",
        email: "  ADMIN@PANELIOS.CL  ",
        password: "ClaveSegura2026!",
        role: "Admin",
      },
      ["admin@panelios.cl"]
    );
    expect(duplicate.valid).toBe(false);
    if (!duplicate.valid) {
      expect(duplicate.errors.email).toMatch(/registrado|existe/i);
    }

    const shortPwd = validateNewAccountInput(
      {
        name: "Usuario",
        email: "nuevo@panelios.cl",
        password: "1234567",
        role: "Admin",
      },
      []
    );
    expect(shortPwd.valid).toBe(false);
    if (!shortPwd.valid) {
      expect(shortPwd.errors.password).toMatch(/8/);
    }

    const whitespacePwd = validateNewAccountInput(
      {
        name: "Usuario",
        email: "nuevo@panelios.cl",
        password: "        ",
        role: "Admin",
      },
      []
    );
    expect(whitespacePwd.valid).toBe(false);
    if (!whitespacePwd.valid) {
      expect(whitespacePwd.errors.password).toBeTruthy();
    }

    const badRole = validateNewAccountInput(
      {
        name: "Usuario",
        email: "nuevo@panelios.cl",
        password: "ClaveSegura2026!",
        role: "Solo Lectura",
      },
      []
    );
    expect(badRole.valid).toBe(false);
    if (!badRole.valid) {
      expect(badRole.errors.role).toBeTruthy();
    }

    const emptyName = validateNewAccountInput(
      {
        name: "   ",
        email: "nuevo@panelios.cl",
        password: "ClaveSegura2026!",
        role: "Super Admin",
      },
      []
    );
    expect(emptyName.valid).toBe(false);
    if (!emptyName.valid) {
      expect(emptyName.errors.name).toBeTruthy();
    }
  });
});

describe("admin-auth-logic — gobierno y protección de cuentas (RF-25)", () => {
  const owner = makeAccount({
    id: "acc-owner",
    name: "Titular",
    email: "superadmin@panelios.cl",
    role: "Super Admin",
    status: "Activo",
    isOwner: true,
  });
  const secondSuper = makeAccount({
    id: "acc-super-2",
    name: "Segundo Super",
    email: "super2@panelios.cl",
    role: "Super Admin",
    status: "Activo",
    isOwner: false,
  });
  const regularAdmin = makeAccount({
    id: "acc-admin-1",
    name: "Comercial",
    email: "admin@panelios.cl",
    role: "Admin",
    status: "Activo",
    isOwner: false,
  });

  it("impide suspender o revocar la cuenta Super Admin titular incluso existiendo otro Super Admin activo", () => {
    const accounts = [owner, secondSuper, regularAdmin];

    const suspendCheck = canModifyAccountStatusOrRevoke(
      owner,
      secondSuper.id,
      accounts,
      "suspend"
    );
    expect(suspendCheck.allowed).toBe(false);
    expect(suspendCheck.reason).toMatch(/titular/i);

    const revokeCheck = canModifyAccountStatusOrRevoke(
      owner,
      secondSuper.id,
      accounts,
      "revoke"
    );
    expect(revokeCheck.allowed).toBe(false);
    expect(revokeCheck.reason).toMatch(/titular/i);
  });

  it("impide que el Super Admin activo se auto-suspenda o auto-revoque", () => {
    const accounts = [owner, secondSuper, regularAdmin];

    const selfSuspend = canModifyAccountStatusOrRevoke(
      secondSuper,
      secondSuper.id,
      accounts,
      "suspend"
    );
    expect(selfSuspend.allowed).toBe(false);
    expect(selfSuspend.reason).toMatch(/propia/i);

    const selfRevoke = canModifyAccountStatusOrRevoke(
      secondSuper,
      secondSuper.id,
      accounts,
      "revoke"
    );
    expect(selfRevoke.allowed).toBe(false);
    expect(selfRevoke.reason).toMatch(/propia/i);
  });

  it("impide suspender o revocar al último Super Admin activo del sistema", () => {
    const soloSuperNonOwner = makeAccount({
      id: "acc-super-solo",
      role: "Super Admin",
      status: "Activo",
      isOwner: false,
    });
    const suspendedSuper = makeAccount({
      id: "acc-super-suspended",
      role: "Super Admin",
      status: "Suspendido",
      isOwner: false,
    });
    const accounts = [soloSuperNonOwner, suspendedSuper, regularAdmin];

    const suspendLast = canModifyAccountStatusOrRevoke(
      soloSuperNonOwner,
      "external-actor",
      accounts,
      "suspend"
    );
    expect(suspendLast.allowed).toBe(false);
    expect(suspendLast.reason).toMatch(/al menos una cuenta Super Admin activa/i);

    const revokeLast = canModifyAccountStatusOrRevoke(
      soloSuperNonOwner,
      "external-actor",
      accounts,
      "revoke"
    );
    expect(revokeLast.allowed).toBe(false);
    expect(revokeLast.reason).toMatch(/al menos una cuenta Super Admin activa/i);
  });

  it("permite suspender/revocar a otro Admin o a un segundo Super Admin no titular cuando queda otro Super Admin activo", () => {
    const accounts = [owner, secondSuper, regularAdmin];

    expect(
      canModifyAccountStatusOrRevoke(regularAdmin, owner.id, accounts, "suspend")
    ).toEqual({ allowed: true });
    expect(
      canModifyAccountStatusOrRevoke(regularAdmin, owner.id, accounts, "revoke")
    ).toEqual({ allowed: true });
    expect(
      canModifyAccountStatusOrRevoke(secondSuper, owner.id, accounts, "suspend")
    ).toEqual({ allowed: true });
    expect(
      canModifyAccountStatusOrRevoke(secondSuper, owner.id, accounts, "revoke")
    ).toEqual({ allowed: true });
  });

  it("permite reactivar una cuenta suspendida por otro Super Admin", () => {
    const suspendedAdmin = makeAccount({
      id: "acc-admin-susp",
      status: "Suspendido",
    });
    const accounts = [owner, suspendedAdmin];

    expect(
      canModifyAccountStatusOrRevoke(
        suspendedAdmin,
        owner.id,
        accounts,
        "reactivate"
      )
    ).toEqual({ allowed: true });
  });
});

describe("admin-auth-logic — sanitización, iniciales, auditoría y nombre de respaldo (RF-30, RF-31, RNF-2)", () => {
  it("sanitizeAccountForPublic elimina passwordHash, salt y cualquier campo secreto", () => {
    const stored: StoredAdminAccount & { extraSecret?: string } = {
      id: "acc-1",
      name: "Iván Román",
      email: "ivan@panelios.cl",
      role: "Super Admin",
      status: "Activo",
      isOwner: true,
      createdAt: "2026-12-01T10:00:00.000Z",
      lastLoginAt: "2026-12-08T12:00:00.000Z",
      passwordHash: "secret-scrypt-hash",
      salt: "secret-salt-value",
      extraSecret: "never-expose",
    };

    const sanitized = sanitizeAccountForPublic(stored);

    expect(sanitized).toEqual({
      id: "acc-1",
      name: "Iván Román",
      email: "ivan@panelios.cl",
      role: "Super Admin",
      status: "Activo",
      isOwner: true,
      createdAt: "2026-12-01T10:00:00.000Z",
      lastLoginAt: "2026-12-08T12:00:00.000Z",
    });
    expect("passwordHash" in sanitized).toBe(false);
    expect("salt" in sanitized).toBe(false);
    expect("extraSecret" in sanitized).toBe(false);

    const list = sanitizeAccountsForPublic([stored]);
    expect(list).toHaveLength(1);
    expect(JSON.stringify(list)).not.toContain("secret-scrypt-hash");
    expect(JSON.stringify(list)).not.toContain("secret-salt-value");
  });

  it("getInitialsFromName genera iniciales limpias para avatares", () => {
    expect(getInitialsFromName("Iván Román")).toBe("IR");
    expect(getInitialsFromName("Super Admin Panelios")).toBe("SA");
    expect(getInitialsFromName("Camila")).toBe("CA");
    expect(getInitialsFromName("   ")).toBe("AD");
  });

  it("trimAuditEntries ordena cronológicamente inverso y garantiza retención mínima de 200 eventos", () => {
    const entries: AuditEntry[] = Array.from({ length: 260 }, (_, idx) => ({
      id: `AUD-${idx}`,
      timestamp: new Date(
        Date.UTC(2026, 11, 1, 0, idx, 0)
      ).toISOString(),
      actorId: "acc-1",
      actorName: "Super Admin",
      actorRole: "Super Admin",
      action: `Evento ${idx}`,
    }));

    // Incluso si alguien pide un tope menor a 200, nunca baja de 200 (RF-31)
    const minRetained = trimAuditEntries(entries, 50);
    expect(minRetained).toHaveLength(200);
    expect(minRetained[0].id).toBe("AUD-259");
    expect(minRetained[199].id).toBe("AUD-60");

    // Con tope por defecto (500), conserva todos los 260 ordenados más reciente primero
    const defaultRetained = trimAuditEntries(entries);
    expect(defaultRetained).toHaveLength(260);
    expect(defaultRetained[0].id).toBe("AUD-259");
    expect(defaultRetained[259].id).toBe("AUD-0");

    // Con más de 500 eventos, recorta al máximo conservando los 500 más recientes
    const manyEntries: AuditEntry[] = Array.from({ length: 540 }, (_, idx) => ({
      id: `AUD-${idx}`,
      timestamp: new Date(
        Date.UTC(2026, 10, 1, 0, idx, 0)
      ).toISOString(),
      actorId: "acc-1",
      actorName: "Super Admin",
      actorRole: "Super Admin",
      action: `Evento ${idx}`,
    }));
    const capped = trimAuditEntries(manyEntries);
    expect(capped).toHaveLength(AUDIT_MAX_ENTRIES);
    expect(capped[0].id).toBe("AUD-539");
  });

  it("formatBackupFilename genera nombre determinista con now inyectable", () => {
    const date = new Date(Date.UTC(2026, 11, 8, 9, 5, 0));
    expect(formatBackupFilename(date)).toBe(
      "panelios-respaldo-2026-12-08-0905.json"
    );
  });
});
