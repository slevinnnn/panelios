import crypto from "node:crypto";
import fsSync from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import {
  AUDIT_MAX_ENTRIES,
  trimAuditEntries,
  type AdminSessionRecord,
  type StoredAdminAccount,
} from "@/lib/admin-auth-logic";
import {
  createDefaultPlatformConfig,
  normalizePlatformConfig,
} from "@/lib/admin-config-logic";
import type { AdminRole, AuditEntry, PlatformConfig } from "@/lib/admin-types";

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

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
  options?: StorageOptions
): string {
  return path.join(resolveDataDir(options?.dataDir), fileName);
}

export async function withFileLock<T>(
  filePath: string,
  operation: () => Promise<T>
): Promise<T> {
  const key = path.resolve(filePath);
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
  data: unknown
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

export async function readRawQuotes(
  options?: StorageOptions
): Promise<unknown[]> {
  const filePath = resolveStorageFilePath(STORAGE_FILES.quotes, options);
  const parsed = await readJsonFileOrNull<unknown>(filePath);
  return Array.isArray(parsed) ? parsed : [];
}

export async function writeRawQuotes(
  quotes: unknown[],
  options?: StorageOptions
): Promise<void> {
  const filePath = resolveStorageFilePath(STORAGE_FILES.quotes, options);
  await withFileLock(filePath, async () => {
    await writeJsonAtomic(filePath, quotes);
  });
}

export async function updateRawQuotes(
  updater: (current: unknown[]) => unknown[] | Promise<unknown[]>,
  options?: StorageOptions
): Promise<unknown[]> {
  const filePath = resolveStorageFilePath(STORAGE_FILES.quotes, options);
  return withFileLock(filePath, async () => {
    const parsed = await readJsonFileOrNull<unknown>(filePath);
    const current = Array.isArray(parsed) ? parsed : [];
    const updated = await updater(current);
    await writeJsonAtomic(filePath, updated);
    return updated;
  });
}

export async function readRawMaintenances(
  options?: StorageOptions
): Promise<unknown[]> {
  const filePath = resolveStorageFilePath(STORAGE_FILES.maintenances, options);
  const parsed = await readJsonFileOrNull<unknown>(filePath);
  return Array.isArray(parsed) ? parsed : [];
}

export async function updateRawMaintenances(
  updater: (current: unknown[]) => unknown[] | Promise<unknown[]>,
  options?: StorageOptions
): Promise<unknown[]> {
  const filePath = resolveStorageFilePath(STORAGE_FILES.maintenances, options);
  return withFileLock(filePath, async () => {
    const parsed = await readJsonFileOrNull<unknown>(filePath);
    const current = Array.isArray(parsed) ? parsed : [];
    const updated = await updater(current);
    await writeJsonAtomic(filePath, updated);
    return updated;
  });
}

export async function readStoredAccounts(
  options?: StorageOptions
): Promise<StoredAdminAccount[] | null> {
  const filePath = resolveStorageFilePath(STORAGE_FILES.accounts, options);
  const parsed = await readJsonFileOrNull<unknown>(filePath);
  if (!Array.isArray(parsed)) return null;
  return parsed as StoredAdminAccount[];
}

export async function writeStoredAccounts(
  accounts: StoredAdminAccount[],
  options?: StorageOptions
): Promise<void> {
  const filePath = resolveStorageFilePath(STORAGE_FILES.accounts, options);
  await withFileLock(filePath, async () => {
    await writeJsonAtomic(filePath, accounts);
  });
}

export async function readSessions(
  options?: StorageOptions
): Promise<AdminSessionRecord[]> {
  const filePath = resolveStorageFilePath(STORAGE_FILES.sessions, options);
  const parsed = await readJsonFileOrNull<unknown>(filePath);
  return Array.isArray(parsed) ? (parsed as AdminSessionRecord[]) : [];
}

export async function writeSessions(
  sessions: AdminSessionRecord[],
  options?: StorageOptions
): Promise<void> {
  const filePath = resolveStorageFilePath(STORAGE_FILES.sessions, options);
  await withFileLock(filePath, async () => {
    await writeJsonAtomic(filePath, sessions);
  });
}

export async function readPlatformConfig(
  options?: StorageOptions
): Promise<PlatformConfig> {
  const filePath = resolveStorageFilePath(STORAGE_FILES.platform, options);
  const parsed = await readJsonFileOrNull<unknown>(filePath);
  if (parsed === null) {
    return createDefaultPlatformConfig();
  }
  return normalizePlatformConfig(parsed);
}

export function readPlatformConfigSync(
  options?: StorageOptions
): PlatformConfig {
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
  options?: StorageOptions
): Promise<PlatformConfig> {
  const filePath = resolveStorageFilePath(STORAGE_FILES.platform, options);
  const normalized = normalizePlatformConfig(config);
  await withFileLock(filePath, async () => {
    await writeJsonAtomic(filePath, normalized);
  });
  return normalized;
}

export async function readAuditEntries(
  options?: StorageOptions
): Promise<AuditEntry[]> {
  const filePath = resolveStorageFilePath(STORAGE_FILES.audit, options);
  const parsed = await readJsonFileOrNull<unknown>(filePath);
  if (!Array.isArray(parsed)) return [];
  return trimAuditEntries(parsed as AuditEntry[], AUDIT_MAX_ENTRIES);
}

export async function writeAuditEntries(
  entries: AuditEntry[],
  options?: StorageOptions
): Promise<void> {
  const filePath = resolveStorageFilePath(STORAGE_FILES.audit, options);
  const trimmed = trimAuditEntries(entries, AUDIT_MAX_ENTRIES);
  await withFileLock(filePath, async () => {
    await writeJsonAtomic(filePath, trimmed);
  });
}

export async function appendAuditEntry(
  actor: AuditActor,
  action: string,
  now: Date = new Date(),
  options?: StorageOptions
): Promise<AuditEntry> {
  const filePath = resolveStorageFilePath(STORAGE_FILES.audit, options);
  const entry: AuditEntry = {
    id: `AUD-${now.getTime()}-${crypto.randomBytes(4).toString("hex")}`,
    timestamp: now.toISOString(),
    actorId: actor.id ?? null,
    actorName: actor.name.trim() || "Sistema",
    actorRole: actor.role,
    action: action.trim(),
  };

  await withFileLock(filePath, async () => {
    const parsed = await readJsonFileOrNull<unknown>(filePath);
    const current = Array.isArray(parsed) ? (parsed as AuditEntry[]) : [];
    const next = trimAuditEntries([entry, ...current], AUDIT_MAX_ENTRIES);
    await writeJsonAtomic(filePath, next);
  });

  return entry;
}
