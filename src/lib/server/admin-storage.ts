import crypto from "node:crypto";
import fsSync from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import {
  AUDIT_MAX_ENTRIES,
  SESSION_IDLE_TIMEOUT_MS,
  trimAuditEntries,
  type AdminSessionRecord,
  type StoredAdminAccount,
} from "@/lib/admin-auth-logic";
import {
  createDefaultPlatformConfig,
  normalizePlatformConfig,
} from "@/lib/admin-config-logic";
import type { AdminRole, AuditEntry, PlatformConfig } from "@/lib/admin-types";
import {
  getSupabaseAdminClient,
  shouldUseSupabaseStorage,
} from "@/lib/server/supabase-server";

export interface StorageOptions {
  dataDir?: string;
}

export interface AuditActor {
  id?: string | null;
  name: string;
  role: AdminRole | "Sistema";
}

export const STORAGE_FILES = {
  quotes: "cotizaciones.json",
  maintenances: "mantenciones.json",
  accounts: "admin-accounts.json",
  sessions: "admin-sessions.json",
  platform: "admin-platform.json",
  audit: "admin-audit.json",
} as const;

const fileLocks = new Map<string, Promise<unknown>>();
let cachedPlatformConfig: PlatformConfig | null = null;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function safeIsoOrNow(raw: unknown): string {
  if (typeof raw === "string" && raw.trim().length > 0) {
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) {
      return new Date(parsed).toISOString();
    }
  }
  return new Date().toISOString();
}

function safeDateOnlyOrNull(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const trimmed = raw.trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;
  return null;
}

export function resolveDataDir(dataDir?: string): string {
  if (typeof dataDir === "string" && dataDir.trim().length > 0) {
    return path.resolve(dataDir.trim());
  }
  const envDir = process.env.PANELIOS_DATA_DIR;
  if (typeof envDir === "string" && envDir.trim().length > 0) {
    return path.resolve(envDir.trim());
  }
  return path.join(process.cwd(), "data");
}

export function resolveStorageFilePath(
  fileName: string,
  options?: StorageOptions,
): string {
  return path.join(resolveDataDir(options?.dataDir), fileName);
}

export async function withFileLock<T>(
  filePath: string,
  operation: () => Promise<T>,
): Promise<T> {
  const key = filePath.startsWith("__supabase__:")
    ? filePath
    : path.resolve(filePath);
  const previous = fileLocks.get(key) ?? Promise.resolve();

  let release!: () => void;
  const current = new Promise<void>((resolve) => {
    release = resolve;
  });

  const chained = previous.then(() => current);
  fileLocks.set(key, chained);

  await previous;
  try {
    return await operation();
  } finally {
    release();
    if (fileLocks.get(key) === chained) {
      fileLocks.delete(key);
    }
  }
}

export async function writeJsonAtomic(
  filePath: string,
  data: unknown,
): Promise<void> {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });

  const uniqueSuffix = `${process.pid}.${Date.now()}.${crypto
    .randomBytes(6)
    .toString("hex")}`;
  const tempPath = `${filePath}.${uniqueSuffix}.tmp`;
  const serialized = JSON.stringify(data, null, 2);

  try {
    await fs.writeFile(tempPath, serialized, "utf8");

    let lastError: unknown;
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        await fs.rename(tempPath, filePath);
        return;
      } catch (err) {
        lastError = err;
        const code = (err as NodeJS.ErrnoException)?.code;
        if (
          (code === "EPERM" || code === "EBUSY" || code === "EACCES") &&
          attempt < 3
        ) {
          await sleep(15 * (attempt + 1));
          continue;
        }
        throw err;
      }
    }
    throw lastError;
  } catch (err) {
    await fs.unlink(tempPath).catch(() => undefined);
    throw err;
  }
}

async function readJsonFileOrNull<T>(filePath: string): Promise<T | null> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw) as T;
  } catch (err) {
    const code = (err as NodeJS.ErrnoException)?.code;
    if (code === "ENOENT") {
      return null;
    }
    return null;
  }
}

// ── Helpers de mapeo hacia Supabase PostgreSQL ───────────────────────────────

function mapQuoteRowForDb(item: unknown) {
  const rec = isRecord(item) ? item : {};
  const id =
    typeof rec.id === "string" && rec.id.trim().length > 0
      ? rec.id.trim()
      : `PNL-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;
  const contacto = isRecord(rec.contacto) ? rec.contacto : {};
  const ubicacion = isRecord(rec.ubicacion) ? rec.ubicacion : {};

  return {
    id,
    created_at: safeIsoOrNow(rec.createdAt),
    updated_at: new Date().toISOString(),
    status: typeof rec.status === "string" && rec.status ? rec.status : "Nuevo",
    email: String(contacto.email ?? rec.email ?? "").trim(),
    comuna: String(ubicacion.comuna ?? rec.comuna ?? "").trim(),
    sistema: String(rec.sistema ?? rec.tipoSistema ?? "On-Grid").trim(),
    data: { ...rec, id },
  };
}

function mapMaintenanceRowForDb(item: unknown) {
  const rec = isRecord(item) ? item : {};
  const id =
    typeof rec.id === "string" && rec.id.trim().length > 0
      ? rec.id.trim()
      : `MNT-${crypto.randomBytes(4).toString("hex").toUpperCase()}`;

  return {
    id,
    sale_id: String(rec.saleId ?? "").trim(),
    type: String(rec.type ?? "Mantención Preventiva Completa").trim(),
    status:
      typeof rec.status === "string" && rec.status ? rec.status : "Solicitada",
    scheduled_date: safeDateOnlyOrNull(rec.preferredDate),
    created_at: safeIsoOrNow(rec.createdAt),
    updated_at: new Date().toISOString(),
    data: { ...rec, id },
  };
}

async function syncQuotesTableToSupabase(quotes: unknown[]): Promise<void> {
  const sb = getSupabaseAdminClient();
  if (!sb) throw new Error("Supabase no configurado");

  const rows = quotes.map(mapQuoteRowForDb);
  const keepIds = new Set(rows.map((r) => r.id));

  const { data: existingRows, error: selectErr } = await sb
    .from("quotes")
    .select("id");
  if (selectErr) {
    throw new Error(`Supabase quotes select error: ${selectErr.message}`);
  }

  if (rows.length > 0) {
    const { error: upsertErr } = await sb
      .from("quotes")
      .upsert(rows, { onConflict: "id" });
    if (upsertErr) {
      throw new Error(`Supabase quotes upsert error: ${upsertErr.message}`);
    }
  }

  const idsToDelete = (existingRows ?? [])
    .map((r) => String(r.id))
    .filter((id) => !keepIds.has(id));

  if (idsToDelete.length > 0) {
    const { error: delErr } = await sb
      .from("quotes")
      .delete()
      .in("id", idsToDelete);
    if (delErr) {
      throw new Error(`Supabase quotes delete error: ${delErr.message}`);
    }
  }
}

async function syncMaintenancesTableToSupabase(
  maintenances: unknown[],
): Promise<void> {
  const sb = getSupabaseAdminClient();
  if (!sb) throw new Error("Supabase no configurado");

  const rows = maintenances.map(mapMaintenanceRowForDb);
  const keepIds = new Set(rows.map((r) => r.id));

  const { data: existingRows, error: selectErr } = await sb
    .from("maintenances")
    .select("id");
  if (selectErr) {
    throw new Error(`Supabase maintenances select error: ${selectErr.message}`);
  }

  if (rows.length > 0) {
    const { error: upsertErr } = await sb
      .from("maintenances")
      .upsert(rows, { onConflict: "id" });
    if (upsertErr) {
      throw new Error(
        `Supabase maintenances upsert error: ${upsertErr.message}`,
      );
    }
  }

  const idsToDelete = (existingRows ?? [])
    .map((r) => String(r.id))
    .filter((id) => !keepIds.has(id));

  if (idsToDelete.length > 0) {
    const { error: delErr } = await sb
      .from("maintenances")
      .delete()
      .in("id", idsToDelete);
    if (delErr) {
      throw new Error(`Supabase maintenances delete error: ${delErr.message}`);
    }
  }
}

// ── Quotes ───────────────────────────────────────────────────────────────────

export async function readRawQuotes(
  options?: StorageOptions,
): Promise<unknown[]> {
  if (shouldUseSupabaseStorage(options)) {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb
        .from("quotes")
        .select("data")
        .order("created_at", { ascending: false });
      if (error) {
        throw new Error(`Supabase readRawQuotes error: ${error.message}`);
      }
      return (data ?? []).map((row) => row.data);
    }
  }

  const filePath = resolveStorageFilePath(STORAGE_FILES.quotes, options);
  const parsed = await readJsonFileOrNull<unknown>(filePath);
  return Array.isArray(parsed) ? parsed : [];
}

export async function writeRawQuotes(
  quotes: unknown[],
  options?: StorageOptions,
): Promise<void> {
  if (shouldUseSupabaseStorage(options)) {
    await withFileLock("__supabase__:quotes", async () => {
      await syncQuotesTableToSupabase(quotes);
    });
    return;
  }

  const filePath = resolveStorageFilePath(STORAGE_FILES.quotes, options);
  await withFileLock(filePath, async () => {
    await writeJsonAtomic(filePath, quotes);
  });
}

export async function updateRawQuotes(
  updater: (current: unknown[]) => unknown[] | Promise<unknown[]>,
  options?: StorageOptions,
): Promise<unknown[]> {
  if (shouldUseSupabaseStorage(options)) {
    return withFileLock("__supabase__:quotes", async () => {
      const current = await readRawQuotes(options);
      const updated = await updater(current);
      await syncQuotesTableToSupabase(updated);
      return updated;
    });
  }

  const filePath = resolveStorageFilePath(STORAGE_FILES.quotes, options);
  return withFileLock(filePath, async () => {
    const parsed = await readJsonFileOrNull<unknown>(filePath);
    const current = Array.isArray(parsed) ? parsed : [];
    const updated = await updater(current);
    await writeJsonAtomic(filePath, updated);
    return updated;
  });
}

// ── Maintenances ─────────────────────────────────────────────────────────────

export async function readRawMaintenances(
  options?: StorageOptions,
): Promise<unknown[]> {
  if (shouldUseSupabaseStorage(options)) {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb
        .from("maintenances")
        .select("data")
        .order("created_at", { ascending: false });
      if (error) {
        throw new Error(`Supabase readRawMaintenances error: ${error.message}`);
      }
      return (data ?? []).map((row) => row.data);
    }
  }

  const filePath = resolveStorageFilePath(STORAGE_FILES.maintenances, options);
  const parsed = await readJsonFileOrNull<unknown>(filePath);
  return Array.isArray(parsed) ? parsed : [];
}

export async function updateRawMaintenances(
  updater: (current: unknown[]) => unknown[] | Promise<unknown[]>,
  options?: StorageOptions,
): Promise<unknown[]> {
  if (shouldUseSupabaseStorage(options)) {
    return withFileLock("__supabase__:maintenances", async () => {
      const current = await readRawMaintenances(options);
      const updated = await updater(current);
      await syncMaintenancesTableToSupabase(updated);
      return updated;
    });
  }

  const filePath = resolveStorageFilePath(STORAGE_FILES.maintenances, options);
  return withFileLock(filePath, async () => {
    const parsed = await readJsonFileOrNull<unknown>(filePath);
    const current = Array.isArray(parsed) ? parsed : [];
    const updated = await updater(current);
    await writeJsonAtomic(filePath, updated);
    return updated;
  });
}

// ── Admin Accounts ───────────────────────────────────────────────────────────

export async function readStoredAccounts(
  options?: StorageOptions,
): Promise<StoredAdminAccount[] | null> {
  if (shouldUseSupabaseStorage(options)) {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb
        .from("admin_accounts")
        .select("data")
        .order("id", { ascending: true });
      if (error) {
        throw new Error(`Supabase readStoredAccounts error: ${error.message}`);
      }
      if (!data || data.length === 0) return null;
      return data.map((row) => row.data as StoredAdminAccount);
    }
  }

  const filePath = resolveStorageFilePath(STORAGE_FILES.accounts, options);
  const parsed = await readJsonFileOrNull<unknown>(filePath);
  if (!Array.isArray(parsed)) return null;
  return parsed as StoredAdminAccount[];
}

export async function persistStoredAccounts(
  accounts: StoredAdminAccount[],
  options?: StorageOptions,
): Promise<void> {
  if (shouldUseSupabaseStorage(options)) {
    await withFileLock("__supabase__:accounts", async () => {
      const sb = getSupabaseAdminClient();
      if (!sb) throw new Error("Supabase no configurado");

      const rows = accounts.map((acc) => ({
        id: acc.id,
        email: acc.email,
        role: acc.role,
        data: acc,
        updated_at: new Date().toISOString(),
      }));
      const keepIds = new Set(rows.map((r) => r.id));

      const { data: existingRows, error: selectErr } = await sb
        .from("admin_accounts")
        .select("id");
      if (selectErr) {
        throw new Error(
          `Supabase admin_accounts select error: ${selectErr.message}`,
        );
      }

      if (rows.length > 0) {
        const { error: upsertErr } = await sb
          .from("admin_accounts")
          .upsert(rows, { onConflict: "id" });
        if (upsertErr) {
          throw new Error(
            `Supabase admin_accounts upsert error: ${upsertErr.message}`,
          );
        }
      }

      const idsToDelete = (existingRows ?? [])
        .map((r) => String(r.id))
        .filter((id) => !keepIds.has(id));
      if (idsToDelete.length > 0) {
        const { error: delErr } = await sb
          .from("admin_accounts")
          .delete()
          .in("id", idsToDelete);
        if (delErr) {
          throw new Error(
            `Supabase admin_accounts delete error: ${delErr.message}`,
          );
        }
      }
    });
    return;
  }

  const filePath = resolveStorageFilePath(STORAGE_FILES.accounts, options);
  await writeJsonAtomic(filePath, accounts);
}

export async function writeStoredAccounts(
  accounts: StoredAdminAccount[],
  options?: StorageOptions,
): Promise<void> {
  if (shouldUseSupabaseStorage(options)) {
    await persistStoredAccounts(accounts, options);
    return;
  }

  const filePath = resolveStorageFilePath(STORAGE_FILES.accounts, options);
  await withFileLock(filePath, async () => {
    await writeJsonAtomic(filePath, accounts);
  });
}

// ── Admin Sessions ───────────────────────────────────────────────────────────

export async function readSessions(
  options?: StorageOptions,
): Promise<AdminSessionRecord[]> {
  if (shouldUseSupabaseStorage(options)) {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb.from("admin_sessions").select("data");
      if (error) {
        throw new Error(`Supabase readSessions error: ${error.message}`);
      }
      return (data ?? []).map((row) => row.data as AdminSessionRecord);
    }
  }

  const filePath = resolveStorageFilePath(STORAGE_FILES.sessions, options);
  const parsed = await readJsonFileOrNull<unknown>(filePath);
  return Array.isArray(parsed) ? (parsed as AdminSessionRecord[]) : [];
}

export async function persistSessions(
  sessions: AdminSessionRecord[],
  options?: StorageOptions,
): Promise<void> {
  if (shouldUseSupabaseStorage(options)) {
    await withFileLock("__supabase__:sessions", async () => {
      const sb = getSupabaseAdminClient();
      if (!sb) throw new Error("Supabase no configurado");

      const rows = sessions.map((sess) => {
        const lastActiveMs = Date.parse(sess.lastActivityAt);
        const expiresAtIso = Number.isFinite(lastActiveMs)
          ? new Date(lastActiveMs + SESSION_IDLE_TIMEOUT_MS).toISOString()
          : new Date(Date.now() + SESSION_IDLE_TIMEOUT_MS).toISOString();
        return {
          token_hash: sess.tokenHash,
          account_id: sess.accountId,
          expires_at: expiresAtIso,
          data: sess,
        };
      });
      const keepHashes = new Set(rows.map((r) => r.token_hash));

      const { data: existingRows, error: selectErr } = await sb
        .from("admin_sessions")
        .select("token_hash");
      if (selectErr) {
        throw new Error(
          `Supabase admin_sessions select error: ${selectErr.message}`,
        );
      }

      if (rows.length > 0) {
        const { error: upsertErr } = await sb
          .from("admin_sessions")
          .upsert(rows, { onConflict: "token_hash" });
        if (upsertErr) {
          throw new Error(
            `Supabase admin_sessions upsert error: ${upsertErr.message}`,
          );
        }
      }

      const hashesToDelete = (existingRows ?? [])
        .map((r) => String(r.token_hash))
        .filter((h) => !keepHashes.has(h));
      if (hashesToDelete.length > 0) {
        const { error: delErr } = await sb
          .from("admin_sessions")
          .delete()
          .in("token_hash", hashesToDelete);
        if (delErr) {
          throw new Error(
            `Supabase admin_sessions delete error: ${delErr.message}`,
          );
        }
      }
    });
    return;
  }

  const filePath = resolveStorageFilePath(STORAGE_FILES.sessions, options);
  await writeJsonAtomic(filePath, sessions);
}

export async function writeSessions(
  sessions: AdminSessionRecord[],
  options?: StorageOptions,
): Promise<void> {
  if (shouldUseSupabaseStorage(options)) {
    await persistSessions(sessions, options);
    return;
  }

  const filePath = resolveStorageFilePath(STORAGE_FILES.sessions, options);
  await withFileLock(filePath, async () => {
    await writeJsonAtomic(filePath, sessions);
  });
}

// ── Platform Config ──────────────────────────────────────────────────────────

export async function readPlatformConfig(
  options?: StorageOptions,
): Promise<PlatformConfig> {
  if (shouldUseSupabaseStorage(options)) {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb
        .from("platform_config")
        .select("data")
        .eq("id", "default")
        .maybeSingle();
      if (error) {
        throw new Error(`Supabase readPlatformConfig error: ${error.message}`);
      }
      const normalized =
        data && data.data
          ? normalizePlatformConfig(data.data)
          : createDefaultPlatformConfig();
      cachedPlatformConfig = normalized;
      return normalized;
    }
  }

  const filePath = resolveStorageFilePath(STORAGE_FILES.platform, options);
  const parsed = await readJsonFileOrNull<unknown>(filePath);
  if (parsed === null) {
    return createDefaultPlatformConfig();
  }
  const normalized = normalizePlatformConfig(parsed);
  if (!options?.dataDir) {
    cachedPlatformConfig = normalized;
  }
  return normalized;
}

export function readPlatformConfigSync(
  options?: StorageOptions,
): PlatformConfig {
  if (!options?.dataDir && cachedPlatformConfig) {
    return cachedPlatformConfig;
  }
  const filePath = resolveStorageFilePath(STORAGE_FILES.platform, options);
  try {
    const raw = fsSync.readFileSync(filePath, "utf8");
    const parsed = JSON.parse(raw) as unknown;
    return normalizePlatformConfig(parsed);
  } catch {
    return createDefaultPlatformConfig();
  }
}

export async function writePlatformConfig(
  config: PlatformConfig,
  options?: StorageOptions,
): Promise<PlatformConfig> {
  const normalized = normalizePlatformConfig(config);

  if (shouldUseSupabaseStorage(options)) {
    await withFileLock("__supabase__:platform", async () => {
      const sb = getSupabaseAdminClient();
      if (!sb) throw new Error("Supabase no configurado");
      const { error } = await sb.from("platform_config").upsert(
        {
          id: "default",
          data: normalized,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "id" },
      );
      if (error) {
        throw new Error(`Supabase writePlatformConfig error: ${error.message}`);
      }
    });
    cachedPlatformConfig = normalized;
    return normalized;
  }

  const filePath = resolveStorageFilePath(STORAGE_FILES.platform, options);
  await withFileLock(filePath, async () => {
    await writeJsonAtomic(filePath, normalized);
  });
  if (!options?.dataDir) {
    cachedPlatformConfig = normalized;
  }
  return normalized;
}

// ── Audit Entries ────────────────────────────────────────────────────────────

export async function readAuditEntries(
  options?: StorageOptions,
): Promise<AuditEntry[]> {
  if (shouldUseSupabaseStorage(options)) {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { data, error } = await sb
        .from("audit_entries")
        .select("id, timestamp, actor_id, actor_name, actor_role, action")
        .order("timestamp", { ascending: false })
        .limit(AUDIT_MAX_ENTRIES);
      if (error) {
        throw new Error(`Supabase readAuditEntries error: ${error.message}`);
      }
      return (data ?? []).map((row) => ({
        id: String(row.id),
        timestamp: String(row.timestamp),
        actorId: row.actor_id ? String(row.actor_id) : null,
        actorName: String(row.actor_name),
        actorRole: row.actor_role as AuditEntry["actorRole"],
        action: String(row.action),
      }));
    }
  }

  const filePath = resolveStorageFilePath(STORAGE_FILES.audit, options);
  const parsed = await readJsonFileOrNull<unknown>(filePath);
  if (!Array.isArray(parsed)) return [];
  return trimAuditEntries(parsed as AuditEntry[], AUDIT_MAX_ENTRIES);
}

export async function writeAuditEntries(
  entries: AuditEntry[],
  options?: StorageOptions,
): Promise<void> {
  const trimmed = trimAuditEntries(entries, AUDIT_MAX_ENTRIES);

  if (shouldUseSupabaseStorage(options)) {
    await withFileLock("__supabase__:audit", async () => {
      const sb = getSupabaseAdminClient();
      if (!sb) throw new Error("Supabase no configurado");
      const rows = trimmed.map((e) => ({
        id: e.id,
        timestamp: safeIsoOrNow(e.timestamp),
        actor_id: e.actorId,
        actor_name: e.actorName,
        actor_role: e.actorRole,
        action: e.action,
      }));
      if (rows.length > 0) {
        const { error } = await sb
          .from("audit_entries")
          .upsert(rows, { onConflict: "id" });
        if (error) {
          throw new Error(`Supabase writeAuditEntries error: ${error.message}`);
        }
      }
    });
    return;
  }

  const filePath = resolveStorageFilePath(STORAGE_FILES.audit, options);
  await withFileLock(filePath, async () => {
    await writeJsonAtomic(filePath, trimmed);
  });
}

export async function appendAuditEntry(
  actor: AuditActor,
  action: string,
  now: Date = new Date(),
  options?: StorageOptions,
): Promise<AuditEntry> {
  const entry: AuditEntry = {
    id: `AUD-${now.getTime()}-${crypto.randomBytes(4).toString("hex")}`,
    timestamp: now.toISOString(),
    actorId: actor.id ?? null,
    actorName: actor.name.trim() || "Sistema",
    actorRole: actor.role,
    action: action.trim(),
  };

  if (shouldUseSupabaseStorage(options)) {
    const sb = getSupabaseAdminClient();
    if (sb) {
      const { error } = await sb.from("audit_entries").insert({
        id: entry.id,
        timestamp: entry.timestamp,
        actor_id: entry.actorId,
        actor_name: entry.actorName,
        actor_role: entry.actorRole,
        action: entry.action,
      });
      if (error) {
        throw new Error(`Supabase appendAuditEntry error: ${error.message}`);
      }
      return entry;
    }
  }

  const filePath = resolveStorageFilePath(STORAGE_FILES.audit, options);
  await withFileLock(filePath, async () => {
    const parsed = await readJsonFileOrNull<unknown>(filePath);
    const current = Array.isArray(parsed) ? (parsed as AuditEntry[]) : [];
    const next = trimAuditEntries([entry, ...current], AUDIT_MAX_ENTRIES);
    await writeJsonAtomic(filePath, next);
  });

  return entry;
}
