import {
  ADMIN_ROLES,
  type AdminRole,
  type AuditEntry,
  type PublicAdminAccount,
} from "@/lib/admin-types";

export const SESSION_IDLE_TIMEOUT_MS = 8 * 60 * 60 * 1000;
export const SESSION_IDLE_TIMEOUT_SECONDS = 8 * 60 * 60;
export const MIN_ADMIN_PASSWORD_LENGTH = 8;
export const AUDIT_MIN_RETENTION = 200;
export const AUDIT_MAX_ENTRIES = 500;

export const GENERIC_LOGIN_ERROR = "Correo o contraseña incorrectos";
export const SUSPENDED_ACCOUNT_ERROR =
  "Tu cuenta se encuentra suspendida. Contacta al Super Admin.";
export const PRODUCTION_UNCONFIGURED_ERROR =
  "Acceso administrativo no configurado en el servidor.";

export interface StoredAdminAccount extends PublicAdminAccount {
  passwordHash: string;
  salt: string;
}

export interface AdminSessionRecord {
  tokenHash: string;
  accountId: string;
  createdAt: string;
  lastActivityAt: string;
}

export type AccountGovernanceAction = "suspend" | "revoke" | "reactivate";

export interface AccountModificationCheck {
  allowed: boolean;
  reason?: string;
}

export type LoginCredentialsValidationResult =
  | {
      valid: true;
      email: string;
      password: string;
      errors: Record<string, string>;
    }
  | {
      valid: false;
      errors: Record<string, string>;
      message: string;
    };

export type NewAccountValidationResult =
  | {
      valid: true;
      data: {
        name: string;
        email: string;
        password: string;
        role: AdminRole;
      };
      errors: Record<string, string>;
    }
  | {
      valid: false;
      errors: Record<string, string>;
      message: string;
    };

const EMAIL_FORMAT_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function normalizeEmail(email: unknown): string {
  if (typeof email !== "string") return "";
  return email.trim().toLowerCase();
}

export function isValidEmailFormat(email: unknown): boolean {
  const normalized = normalizeEmail(email);
  if (!normalized) return false;
  return EMAIL_FORMAT_RE.test(normalized);
}

export function isValidAdminRole(role: unknown): role is AdminRole {
  return (
    typeof role === "string" &&
    (ADMIN_ROLES as readonly string[]).includes(role)
  );
}

export function hasPermissionForRole(
  userRole: AdminRole,
  requiredRole?: AdminRole
): boolean {
  if (!requiredRole) return true;
  if (requiredRole === "Super Admin") {
    return userRole === "Super Admin";
  }
  return userRole === "Admin" || userRole === "Super Admin";
}

export function isSessionExpired(
  lastActivityAtIso: string,
  now: Date,
  idleTimeoutMs: number = SESSION_IDLE_TIMEOUT_MS
): boolean {
  if (typeof lastActivityAtIso !== "string" || !lastActivityAtIso.trim()) {
    return true;
  }
  const lastMs = Date.parse(lastActivityAtIso);
  const nowMs = now instanceof Date ? now.getTime() : Number.NaN;
  if (!Number.isFinite(lastMs) || !Number.isFinite(nowMs)) {
    return true;
  }
  return nowMs - lastMs > idleTimeoutMs;
}

export function validateLoginCredentialsInput(
  input: unknown
): LoginCredentialsValidationResult {
  const rec = isRecord(input) ? input : {};
  const errors: Record<string, string> = {};

  const email = normalizeEmail(rec.email);
  const password = typeof rec.password === "string" ? rec.password : "";

  if (!email) {
    errors.email = "Ingresa tu correo electrónico corporativo.";
  } else if (!isValidEmailFormat(email)) {
    errors.email = "Ingresa un correo electrónico con formato válido.";
  }

  if (!password) {
    errors.password = "Ingresa tu contraseña.";
  }

  const firstError = Object.values(errors)[0];
  if (firstError) {
    return {
      valid: false,
      errors,
      message: firstError,
    };
  }

  return {
    valid: true,
    email,
    password,
    errors: {},
  };
}

export function validateNewAccountInput(
  input: unknown,
  existingEmails: readonly string[]
): NewAccountValidationResult {
  const rec = isRecord(input) ? input : {};
  const errors: Record<string, string> = {};

  const name = typeof rec.name === "string" ? rec.name.trim() : "";
  const email = normalizeEmail(rec.email);
  const password = typeof rec.password === "string" ? rec.password : "";
  const role = rec.role;

  if (!name) {
    errors.name = "Ingresa el nombre completo del administrador.";
  }

  if (!email) {
    errors.email = "Ingresa un correo electrónico corporativo.";
  } else if (!isValidEmailFormat(email)) {
    errors.email = "Ingresa un correo electrónico con formato válido.";
  } else {
    const existingSet = new Set(existingEmails.map((e) => normalizeEmail(e)));
    if (existingSet.has(email)) {
      errors.email = "Ya existe una cuenta registrada con este correo.";
    }
  }

  if (
    password.length < MIN_ADMIN_PASSWORD_LENGTH ||
    password.trim().length === 0
  ) {
    errors.password = `La contraseña inicial debe tener al menos ${MIN_ADMIN_PASSWORD_LENGTH} caracteres.`;
  }

  if (!isValidAdminRole(role)) {
    errors.role = "Selecciona un rol válido (Admin o Super Admin).";
  }

  const firstError = Object.values(errors)[0];
  if (firstError) {
    return {
      valid: false,
      errors,
      message: firstError,
    };
  }

  return {
    valid: true,
    data: {
      name,
      email,
      password,
      role: role as AdminRole,
    },
    errors: {},
  };
}

export function canModifyAccountStatusOrRevoke(
  target: Pick<PublicAdminAccount, "id" | "role" | "status" | "isOwner">,
  actorId: string,
  accounts: readonly Pick<
    PublicAdminAccount,
    "id" | "role" | "status" | "isOwner"
  >[],
  action: AccountGovernanceAction = "suspend"
): AccountModificationCheck {
  if (action === "reactivate") {
    if (target.id === actorId) {
      return {
        allowed: false,
        reason: "No puedes modificar el estado de tu propia cuenta.",
      };
    }
    return { allowed: true };
  }

  if (target.isOwner) {
    return {
      allowed: false,
      reason:
        "La cuenta Super Admin titular está protegida y no puede ser suspendida ni revocada.",
    };
  }

  if (target.id === actorId) {
    return {
      allowed: false,
      reason: "No puedes suspender ni revocar tu propia cuenta activa.",
    };
  }

  if (target.role === "Super Admin") {
    const otherActiveSuperAdmins = accounts.filter(
      (acc) =>
        acc.id !== target.id &&
        acc.role === "Super Admin" &&
        acc.status === "Activo"
    ).length;

    if (otherActiveSuperAdmins === 0) {
      return {
        allowed: false,
        reason:
          "Debe permanecer al menos una cuenta Super Admin activa en el sistema.",
      };
    }
  }

  return { allowed: true };
}

export function sanitizeAccountForPublic(
  account: StoredAdminAccount | PublicAdminAccount
): PublicAdminAccount {
  return {
    id: account.id,
    name: account.name,
    email: account.email,
    role: account.role,
    status: account.status,
    isOwner: Boolean(account.isOwner),
    createdAt: account.createdAt,
    lastLoginAt: account.lastLoginAt ?? null,
  };
}

export function sanitizeAccountsForPublic(
  accounts: readonly (StoredAdminAccount | PublicAdminAccount)[]
): PublicAdminAccount[] {
  return accounts.map((acc) => sanitizeAccountForPublic(acc));
}

export function getInitialsFromName(name: string): string {
  const parts = (name ?? "")
    .trim()
    .split(/\s+/)
    .filter((part) => part.length > 0);

  if (parts.length === 0) return "AD";
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`.toUpperCase();
}

export function trimAuditEntries(
  entries: readonly AuditEntry[],
  maxEntries: number = AUDIT_MAX_ENTRIES
): AuditEntry[] {
  const effectiveMax = Math.max(
    AUDIT_MIN_RETENTION,
    Number.isFinite(maxEntries) ? Math.floor(maxEntries) : AUDIT_MAX_ENTRIES
  );

  return [...entries]
    .sort((a, b) => {
      const timeA = Date.parse(a.timestamp);
      const timeB = Date.parse(b.timestamp);
      const safeA = Number.isFinite(timeA) ? timeA : Number.NEGATIVE_INFINITY;
      const safeB = Number.isFinite(timeB) ? timeB : Number.NEGATIVE_INFINITY;
      return safeB - safeA;
    })
    .slice(0, effectiveMax);
}

export function formatBackupFilename(now: Date): string {
  const pad = (n: number) => String(n).padStart(2, "0");
  const year = now.getUTCFullYear();
  const month = pad(now.getUTCMonth() + 1);
  const day = pad(now.getUTCDate());
  const hours = pad(now.getUTCHours());
  const minutes = pad(now.getUTCMinutes());
  return `panelios-respaldo-${year}-${month}-${day}-${hours}${minutes}.json`;
}
