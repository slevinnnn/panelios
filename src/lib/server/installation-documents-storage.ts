import fs from "node:fs/promises";
import path from "node:path";
import {
  resolveDataDir,
  type StorageOptions,
} from "@/lib/server/admin-storage";
import {
  getSupabaseAdminClient,
  shouldUseSupabaseStorage,
} from "@/lib/server/supabase-server";

export const INSTALLATION_DOCUMENTS_BUCKET = "installation-documents" as const;

function sanitizeStorageSubpath(storagePath: string): string {
  const normalized = storagePath
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .split("/")
    .filter((segment) => segment && segment !== "." && segment !== "..")
    .join("/");
  if (!normalized) {
    throw new Error("Ruta de almacenamiento inválida.");
  }
  return normalized;
}

function resolveLocalDocumentPath(
  storagePath: string,
  options?: StorageOptions,
): string {
  const baseDir = path.resolve(
    resolveDataDir(options?.dataDir),
    INSTALLATION_DOCUMENTS_BUCKET,
  );
  const safeSubpath = sanitizeStorageSubpath(storagePath);
  const fullPath = path.resolve(baseDir, safeSubpath);
  if (!fullPath.startsWith(baseDir)) {
    throw new Error("Ruta fuera del directorio permitido.");
  }
  return fullPath;
}

export async function uploadInstallationDocumentBinary(
  params: {
    readonly storagePath: string;
    readonly buffer: Buffer;
    readonly mimeType: string;
  },
  options?: StorageOptions,
): Promise<void> {
  const safePath = sanitizeStorageSubpath(params.storagePath);

  if (shouldUseSupabaseStorage(options)) {
    const sb = getSupabaseAdminClient();
    if (!sb) throw new Error("Supabase no configurado");
    const { error } = await sb.storage
      .from(INSTALLATION_DOCUMENTS_BUCKET)
      .upload(safePath, params.buffer, {
        contentType: params.mimeType,
        upsert: false,
      });
    if (error) {
      throw new Error(`Error al subir archivo a Supabase Storage: ${error.message}`);
    }
    return;
  }

  const localPath = resolveLocalDocumentPath(safePath, options);
  await fs.mkdir(path.dirname(localPath), { recursive: true });
  await fs.writeFile(localPath, params.buffer);
}

export async function downloadInstallationDocumentBinary(
  storagePath: string,
  options?: StorageOptions,
): Promise<Buffer | null> {
  const safePath = sanitizeStorageSubpath(storagePath);

  if (shouldUseSupabaseStorage(options)) {
    const sb = getSupabaseAdminClient();
    if (!sb) throw new Error("Supabase no configurado");
    const { data, error } = await sb.storage
      .from(INSTALLATION_DOCUMENTS_BUCKET)
      .download(safePath);
    if (error || !data) {
      return null;
    }
    const arrayBuffer = await data.arrayBuffer();
    return Buffer.from(arrayBuffer);
  }

  const localPath = resolveLocalDocumentPath(safePath, options);
  try {
    return await fs.readFile(localPath);
  } catch {
    return null;
  }
}

export async function deleteInstallationDocumentBinary(
  storagePath: string,
  options?: StorageOptions,
): Promise<void> {
  const safePath = sanitizeStorageSubpath(storagePath);

  if (shouldUseSupabaseStorage(options)) {
    const sb = getSupabaseAdminClient();
    if (!sb) return;
    await sb.storage
      .from(INSTALLATION_DOCUMENTS_BUCKET)
      .remove([safePath])
      .catch(() => undefined);
    return;
  }

  const localPath = resolveLocalDocumentPath(safePath, options);
  await fs.unlink(localPath).catch(() => undefined);
}
