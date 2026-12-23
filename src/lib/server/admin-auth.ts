import crypto from "node:crypto";
import { cookies } from "next/headers";
import {
  GENERIC_LOGIN_ERROR,
  PRODUCTION_UNCONFIGURED_ERROR,
  SESSION_IDLE_TIMEOUT_MS,
  SESSION_IDLE_TIMEOUT_SECONDS,
  SUSPENDED_ACCOUNT_ERROR,
  canModifyAccountStatusOrRevoke,
  hasPermissionForRole,
  isSessionExpired,
  isValidEmailFormat,
  normalizeEmail,
  sanitizeAccountForPublic,
  sanitizeAccountsForPublic,
  validateLoginCredentialsInput,
  validateNewAccountInput,
  type AdminSessionRecord,
  type StoredAdminAccount,
} from "@/lib/admin-auth-logic";
import type {
  AdminAccountStatus,
  AdminRole,
  PublicAdminAccount,
} from "@/lib/admin-types";
import {
  STORAGE_FILES,
  appendAuditEntry,
  persistSessions,
  persistStoredAccounts,
  readSessions,
  readStoredAccounts,
  resolveStorageFilePath,
  withFileLock,
  writeSessions,
  writeStoredAccounts,
  type StorageOptions,
} from "@/lib/server/admin-storage";

export const ADMIN_SESSION_COOKIE_NAME = "panelios_admin_session";

// Credenciales base documentadas exclusivamente para desarrollo y pruebas (RF-8).
// En producción nunca se utilizan; si faltan variables de entorno, el acceso se bloquea fail-closed.
export const DEFAULT_DEV_SUPERADMIN_EMAIL = "superadmin@panelios.cl";
export const DEFAULT_DEV_SUPERADMIN_PASSWORD = "PaneliosSuper2026!";
export const DEFAULT_DEV_SUPERADMIN_NAME = "Super Admin Panelios";
export const DEFAULT_DEV_ADMIN_EMAIL = "admin@panelios.cl";
export const DEFAULT_DEV_ADMIN_PASSWORD = "PaneliosAdmin2026!";
export const DEFAULT_DEV_ADMIN_NAME = "Admin Comercial Panelios";

const SCRYPT_KEY_LENGTH = 64;
const SALT_BYTES = 16;

export interface AuthOptions extends StorageOptions {
  env?: NodeJS.ProcessEnv;
  now?: Date;
}

export type EnsureAccountsResult =
  | { configured: true; accounts: StoredAdminAccount[] }
  | { configured: false; error: string };

export type AuthenticateResult =
  | {
      ok: true;
      user: PublicAdminAccount;
      token: string;
      expiresAt: string;
    }
  | {
      ok: false;
      status: 400 | 401 | 403 | 503;
      error: string;
      errors?: Record<string, string>;
    };

export type RequireAdminSessionResult =
  | { ok: true; user: PublicAdminAccount }
  | { ok: false; status: 401 | 403; error: string };

export type AccountMutationResult =
  | { ok: true; account: PublicAdminAccount }
  | {
      ok: false;
      status: 400 | 403 | 404 | 409 | 503;
      error: string;
      errors?: Record<string, string>;
    };

export type AccountRevokeResult =
  | { ok: true; revoked: PublicAdminAccount }
  | { ok: false; status: 403 | 404 | 503; error: string };

export function isProductionEnv(
  env: NodeJS.ProcessEnv = process.env
): boolean {
  return env.NODE_ENV === "production";
}

export function hashPassword(
  password: string,
  saltHex?: string
): { salt: string; passwordHash: string } {
  const salt = saltHex ?? crypto.randomBytes(SALT_BYTES).toString("hex");
  const derived = crypto.scryptSync(password, salt, SCRYPT_KEY_LENGTH);
  return {
    salt,
    passwordHash: derived.toString("hex"),
  };
}

export function verifyPassword(
  password: string,
  salt: string,
  expectedHashHex: string
): boolean {
  if (
    typeof password !== "string" ||
    password.length === 0 ||
    typeof salt !== "string" ||
    salt.length === 0 ||
    typeof expectedHashHex !== "string" ||
    expectedHashHex.length === 0
  ) {
    return false;
  }

  if (expectedHashHex.length % 2 !== 0 || !/^[0-9a-fA-F]+$/.test(expectedHashHex)) {
    return false;
  }

  try {
    const derived = crypto.scryptSync(password, salt, SCRYPT_KEY_LENGTH);
    const expected = Buffer.from(expectedHashHex, "hex");
    if (derived.length !== expected.length) {
      return false;
    }
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function hashSessionToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export function generateSessionToken(): string {
  return crypto.randomBytes(32).toString("hex");
}

function createStoredAccountRecord(params: {
  id: string;
  name: string;
  email: string;
  password: string;
  role: AdminRole;
  isOwner: boolean;
  createdAt: string;
}): StoredAdminAccount {
  const { salt, passwordHash } = hashPassword(params.password);
  return {
    id: params.id,
    name: params.name.trim(),
    email: normalizeEmail(params.email),
    role: params.role,
    status: "Activo",
    isOwner: params.isOwner,
    createdAt: params.createdAt,
    lastLoginAt: null,
    salt,
    passwordHash,
  };
}

function readNonEmptyEnv(
  env: NodeJS.ProcessEnv,
  key: string
): string | undefined {
  const raw = env[key];
  if (typeof raw !== "string") return undefined;
  return raw.trim().length > 0 ? raw : undefined;
}

export async function ensureInitialAccounts(
  options?: AuthOptions
): Promise<EnsureAccountsResult> {
  const env = options?.env ?? process.env;
  const now = options?.now ?? new Date();
  const accountsFile = resolveStorageFilePath(STORAGE_FILES.accounts, options);

  return withFileLock(accountsFile, async () => {
    const existing = await readStoredAccounts(options);
    if (existing && existing.length > 0) {
      return { configured: true, accounts: existing };
    }

    const prod = isProductionEnv(env);
    const envSuperEmail = normalizeEmail(env.PANELIOS_SUPERADMIN_EMAIL);
    const envSuperPassword = readNonEmptyEnv(env, "PANELIOS_SUPERADMIN_PASSWORD");
    const envSuperName =
      readNonEmptyEnv(env, "PANELIOS_SUPERADMIN_NAME")?.trim() ??
      DEFAULT_DEV_SUPERADMIN_NAME;

    const envAdminEmail = normalizeEmail(env.PANELIOS_ADMIN_EMAIL);
    const envAdminPassword = readNonEmptyEnv(env, "PANELIOS_ADMIN_PASSWORD");
    const envAdminName =
      readNonEmptyEnv(env, "PANELIOS_ADMIN_NAME")?.trim() ??
      DEFAULT_DEV_ADMIN_NAME;

    if (prod) {
      if (!isValidEmailFormat(envSuperEmail) || !envSuperPassword) {
        return { configured: false, error: PRODUCTION_UNCONFIGURED_ERROR };
      }

      if (envAdminEmail && !envAdminPassword) {
        return { configured: false, error: PRODUCTION_UNCONFIGURED_ERROR };
      }

      const seeded: StoredAdminAccount[] = [
        createStoredAccountRecord({
          id: "acc-owner",
          name: envSuperName,
          email: envSuperEmail,
          password: envSuperPassword,
          role: "Super Admin",
          isOwner: true,
          createdAt: now.toISOString(),
        }),
      ];

      if (
        isValidEmailFormat(envAdminEmail) &&
        envAdminPassword &&
        envAdminEmail !== envSuperEmail
      ) {
        seeded.push(
          createStoredAccountRecord({
            id: "acc-admin-default",
            name: envAdminName,
            email: envAdminEmail,
            password: envAdminPassword,
            role: "Admin",
            isOwner: false,
            createdAt: now.toISOString(),
          })
        );
      }

      await persistStoredAccounts(seeded, options);
      return { configured: true, accounts: seeded };
    }

    const superEmail = isValidEmailFormat(envSuperEmail)
      ? envSuperEmail
      : DEFAULT_DEV_SUPERADMIN_EMAIL;
    const superPassword = envSuperPassword ?? DEFAULT_DEV_SUPERADMIN_PASSWORD;

    const adminEmail = isValidEmailFormat(envAdminEmail)
      ? envAdminEmail
      : DEFAULT_DEV_ADMIN_EMAIL;
    const adminPassword = envAdminPassword ?? DEFAULT_DEV_ADMIN_PASSWORD;

    const seeded: StoredAdminAccount[] = [
      createStoredAccountRecord({
        id: "acc-owner",
        name: envSuperName,
        email: superEmail,
        password: superPassword,
        role: "Super Admin",
        isOwner: true,
        createdAt: now.toISOString(),
      }),
    ];

    if (adminEmail !== superEmail) {
      seeded.push(
        createStoredAccountRecord({
          id: "acc-admin-default",
          name: envAdminName,
          email: adminEmail,
          password: adminPassword,
          role: "Admin",
          isOwner: false,
          createdAt: now.toISOString(),
        })
      );
    }

    await persistStoredAccounts(seeded, options);
    return { configured: true, accounts: seeded };
  });
}

export async function listPublicAccounts(
  options?: AuthOptions
): Promise<PublicAdminAccount[]> {
  const ensured = await ensureInitialAccounts(options);
  if (!ensured.configured) return [];
  return sanitizeAccountsForPublic(ensured.accounts);
}

export async function invalidateSessionsForAccount(
  accountId: string,
  options?: StorageOptions
): Promise<number> {
  const sessionsFile = resolveStorageFilePath(STORAGE_FILES.sessions, options);
  return withFileLock(sessionsFile, async () => {
    const current = await readSessions(options);
    const remaining = current.filter((s) => s.accountId !== accountId);
    const removedCount = current.length - remaining.length;
    if (removedCount > 0) {
      await persistSessions(remaining, options);
    }
    return removedCount;
  });
}

export async function authenticateWithCredentials(
  input: { email?: unknown; password?: unknown },
  options?: AuthOptions
): Promise<AuthenticateResult> {
  const now = options?.now ?? new Date();
  const validation = validateLoginCredentialsInput(input);
  if (!validation.valid) {
    return {
      ok: false,
      status: 400,
      error: validation.message,
      errors: validation.errors,
    };
  }

  const ensured = await ensureInitialAccounts(options);
  if (!ensured.configured) {
    return {
      ok: false,
      status: 503,
      error: ensured.error,
    };
  }

  const account = ensured.accounts.find(
    (acc) => normalizeEmail(acc.email) === validation.email
  );
  if (!account) {
    return {
      ok: false,
      status: 401,
      error: GENERIC_LOGIN_ERROR,
    };
  }

  const passwordMatches = verifyPassword(
    validation.password,
    account.salt,
    account.passwordHash
  );
  if (!passwordMatches) {
    return {
      ok: false,
      status: 401,
      error: GENERIC_LOGIN_ERROR,
    };
  }

  if (account.status === "Suspendido") {
    return {
      ok: false,
      status: 403,
      error: SUSPENDED_ACCOUNT_ERROR,
    };
  }

  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);
  const nowIso = now.toISOString();

  const sessionsFile = resolveStorageFilePath(STORAGE_FILES.sessions, options);
  await withFileLock(sessionsFile, async () => {
    const existingSessions = await readSessions(options);
    const activeSessions = existingSessions.filter(
      (s) => !isSessionExpired(s.lastActivityAt, now, SESSION_IDLE_TIMEOUT_MS)
    );
    const newSession: AdminSessionRecord = {
      tokenHash,
      accountId: account.id,
      createdAt: nowIso,
      lastActivityAt: nowIso,
    };
    activeSessions.push(newSession);
    await persistSessions(activeSessions, options);
  });

  const updatedAccounts = ensured.accounts.map((acc) =>
    acc.id === account.id ? { ...acc, lastLoginAt: nowIso } : acc
  );
  await writeStoredAccounts(updatedAccounts, options);

  const publicUser = sanitizeAccountForPublic({
    ...account,
    lastLoginAt: nowIso,
  });

  await appendAuditEntry(
    { id: publicUser.id, name: publicUser.name, role: publicUser.role },
    "Inició sesión en el panel",
    now,
    options
  );

  return {
    ok: true,
    user: publicUser,
    token,
    expiresAt: new Date(now.getTime() + SESSION_IDLE_TIMEOUT_MS).toISOString(),
  };
}

export async function verifySessionToken(
  token: string | null | undefined,
  options?: AuthOptions
): Promise<PublicAdminAccount | null> {
  if (typeof token !== "string" || token.trim().length === 0) {
    return null;
  }

  const now = options?.now ?? new Date();
  const tokenHash = hashSessionToken(token);
  const sessionsFile = resolveStorageFilePath(STORAGE_FILES.sessions, options);

  const matchedSession = await withFileLock(sessionsFile, async () => {
    const sessions = await readSessions(options);
    const found = sessions.find((s) => s.tokenHash === tokenHash);
    if (!found) return null;

    if (isSessionExpired(found.lastActivityAt, now, SESSION_IDLE_TIMEOUT_MS)) {
      const remaining = sessions.filter(
        (s) =>
          s.tokenHash !== tokenHash &&
          !isSessionExpired(s.lastActivityAt, now, SESSION_IDLE_TIMEOUT_MS)
      );
      await persistSessions(remaining, options);
      return null;
    }

    return found;
  });

  if (!matchedSession) return null;

  const ensured = await ensureInitialAccounts(options);
  if (!ensured.configured) {
    return null;
  }

  const account = ensured.accounts.find(
    (acc) => acc.id === matchedSession.accountId
  );
  if (!account || account.status !== "Activo") {
    await invalidateSessionsForAccount(matchedSession.accountId, options);
    return null;
  }

  const nowIso = now.toISOString();
  await withFileLock(sessionsFile, async () => {
    const sessions = await readSessions(options);
    let changed = false;
    const updated = sessions
      .filter(
        (s) => !isSessionExpired(s.lastActivityAt, now, SESSION_IDLE_TIMEOUT_MS)
      )
      .map((s) => {
        if (s.tokenHash === tokenHash) {
          changed = true;
          return { ...s, lastActivityAt: nowIso };
        }
        return s;
      });
    if (changed || updated.length !== sessions.length) {
      await persistSessions(updated, options);
    }
  });

  return sanitizeAccountForPublic(account);
}

export async function invalidateSessionToken(
  token: string | null | undefined,
  options?: AuthOptions & { recordAudit?: boolean }
): Promise<PublicAdminAccount | null> {
  if (typeof token !== "string" || token.trim().length === 0) {
    return null;
  }

  const now = options?.now ?? new Date();
  const tokenHash = hashSessionToken(token);
  const sessionsFile = resolveStorageFilePath(STORAGE_FILES.sessions, options);

  const removedSession = await withFileLock(sessionsFile, async () => {
    const sessions = await readSessions(options);
    const found = sessions.find((s) => s.tokenHash === tokenHash) ?? null;
    if (found) {
      const remaining = sessions.filter((s) => s.tokenHash !== tokenHash);
      await persistSessions(remaining, options);
    }
    return found;
  });

  if (!removedSession) return null;

  const accounts = await readStoredAccounts(options);
  const account = accounts?.find((acc) => acc.id === removedSession.accountId);
  if (!account) return null;

  const publicUser = sanitizeAccountForPublic(account);
  if (options?.recordAudit !== false) {
    await appendAuditEntry(
      { id: publicUser.id, name: publicUser.name, role: publicUser.role },
      "Cerró sesión en el panel",
      now,
      options
    );
  }

  return publicUser;
}

export async function createAdminAccount(
  input: unknown,
  actor: PublicAdminAccount,
  options?: AuthOptions
): Promise<AccountMutationResult> {
  const now = options?.now ?? new Date();
  const ensured = await ensureInitialAccounts(options);
  if (!ensured.configured) {
    return { ok: false, status: 503, error: ensured.error };
  }

  const existingEmails = ensured.accounts.map((a) => a.email);
  const validation = validateNewAccountInput(input, existingEmails);
  if (!validation.valid) {
    const status =
      validation.errors.email && /registrado|existe/i.test(validation.errors.email)
        ? 409
        : 400;
    return {
      ok: false,
      status,
      error: validation.message,
      errors: validation.errors,
    };
  }

  const newAccount = createStoredAccountRecord({
    id: `acc-${now.getTime()}-${crypto.randomBytes(4).toString("hex")}`,
    name: validation.data.name,
    email: validation.data.email,
    password: validation.data.password,
    role: validation.data.role,
    isOwner: false,
    createdAt: now.toISOString(),
  });

  await writeStoredAccounts([...ensured.accounts, newAccount], options);

  const publicAccount = sanitizeAccountForPublic(newAccount);
  await appendAuditEntry(
    { id: actor.id, name: actor.name, role: actor.role },
    `Creó la cuenta ${publicAccount.role} para ${publicAccount.name} (${publicAccount.email})`,
    now,
    options
  );

  return { ok: true, account: publicAccount };
}

export async function updateAdminAccountStatus(
  accountId: string,
  newStatus: AdminAccountStatus,
  actor: PublicAdminAccount,
  options?: AuthOptions
): Promise<AccountMutationResult> {
  const now = options?.now ?? new Date();
  const ensured = await ensureInitialAccounts(options);
  if (!ensured.configured) {
    return { ok: false, status: 503, error: ensured.error };
  }

  const target = ensured.accounts.find((acc) => acc.id === accountId);
  if (!target) {
    return { ok: false, status: 404, error: "Cuenta administradora no encontrada." };
  }

  const action = newStatus === "Suspendido" ? "suspend" : "reactivate";
  const check = canModifyAccountStatusOrRevoke(
    target,
    actor.id,
    ensured.accounts,
    action
  );
  if (!check.allowed) {
    return {
      ok: false,
      status: 403,
      error: check.reason ?? "Operación no permitida sobre esta cuenta.",
    };
  }

  const updatedAccounts = ensured.accounts.map((acc) =>
    acc.id === accountId ? { ...acc, status: newStatus } : acc
  );
  await writeStoredAccounts(updatedAccounts, options);

  if (newStatus === "Suspendido") {
    await invalidateSessionsForAccount(accountId, options);
  }

  const updatedAccount = sanitizeAccountForPublic({
    ...target,
    status: newStatus,
  });

  await appendAuditEntry(
    { id: actor.id, name: actor.name, role: actor.role },
    newStatus === "Suspendido"
      ? `Suspendió la cuenta de ${updatedAccount.name} (${updatedAccount.email})`
      : `Reactivó la cuenta de ${updatedAccount.name} (${updatedAccount.email})`,
    now,
    options
  );

  return { ok: true, account: updatedAccount };
}

export async function revokeAdminAccount(
  accountId: string,
  actor: PublicAdminAccount,
  options?: AuthOptions
): Promise<AccountRevokeResult> {
  const now = options?.now ?? new Date();
  const ensured = await ensureInitialAccounts(options);
  if (!ensured.configured) {
    return { ok: false, status: 503, error: ensured.error };
  }

  const target = ensured.accounts.find((acc) => acc.id === accountId);
  if (!target) {
    return { ok: false, status: 404, error: "Cuenta administradora no encontrada." };
  }

  const check = canModifyAccountStatusOrRevoke(
    target,
    actor.id,
    ensured.accounts,
    "revoke"
  );
  if (!check.allowed) {
    return {
      ok: false,
      status: 403,
      error: check.reason ?? "No es posible revocar esta cuenta.",
    };
  }

  const remaining = ensured.accounts.filter((acc) => acc.id !== accountId);
  await writeStoredAccounts(remaining, options);
  await invalidateSessionsForAccount(accountId, options);

  const revokedPublic = sanitizeAccountForPublic(target);
  await appendAuditEntry(
    { id: actor.id, name: actor.name, role: actor.role },
    `Revocó la cuenta de ${revokedPublic.name} (${revokedPublic.email})`,
    now,
    options
  );

  return { ok: true, revoked: revokedPublic };
}

export function buildSessionCookieOptions(
  env: NodeJS.ProcessEnv = process.env
) {
  return {
    name: ADMIN_SESSION_COOKIE_NAME,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: isProductionEnv(env),
    path: "/",
    maxAge: SESSION_IDLE_TIMEOUT_SECONDS,
  };
}

export async function getSessionTokenFromCookies(): Promise<string | null> {
  try {
    const store = await cookies();
    const token = store.get(ADMIN_SESSION_COOKIE_NAME)?.value;
    return typeof token === "string" && token.trim().length > 0 ? token : null;
  } catch {
    return null;
  }
}

export async function getCurrentAdminSession(
  now: Date = new Date(),
  options?: AuthOptions
): Promise<PublicAdminAccount | null> {
  const token = await getSessionTokenFromCookies();
  if (!token) return null;
  return verifySessionToken(token, { ...options, now });
}

export async function requireAdminSession(
  requiredRole?: AdminRole,
  now: Date = new Date(),
  options?: AuthOptions
): Promise<RequireAdminSessionResult> {
  const user = await getCurrentAdminSession(now, options);
  if (!user) {
    return {
      ok: false,
      status: 401,
      error: "Debes iniciar sesión para acceder a este recurso.",
    };
  }

  if (requiredRole && !hasPermissionForRole(user.role, requiredRole)) {
    return {
      ok: false,
      status: 403,
      error: "No tienes permisos suficientes para realizar esta acción.",
    };
  }

  return { ok: true, user };
}

export async function destroyCurrentSession(
  now: Date = new Date(),
  options?: AuthOptions
): Promise<PublicAdminAccount | null> {
  const token = await getSessionTokenFromCookies();
  const invalidated = token
    ? await invalidateSessionToken(token, { ...options, now })
    : null;

  try {
    const store = await cookies();
    store.delete(ADMIN_SESSION_COOKIE_NAME);
  } catch {
    // Ignorar si no hay contexto mutable de cookies
  }

  return invalidated;
}

export async function clearExpiredSessions(
  now: Date = new Date(),
  options?: StorageOptions
): Promise<number> {
  const current = await readSessions(options);
  const active = current.filter(
    (s) => !isSessionExpired(s.lastActivityAt, now, SESSION_IDLE_TIMEOUT_MS)
  );
  const removed = current.length - active.length;
  if (removed > 0) {
    await writeSessions(active, options);
  }
  return removed;
}
