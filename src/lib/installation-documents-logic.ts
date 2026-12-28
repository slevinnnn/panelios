import {
  INSTALLATION_DOCUMENT_KEYS,
  type InstallationDocumentFile,
  type InstallationDocumentKey,
  type InstallationDocumentRecord,
  type InstallationDocumentStatus,
  type InstallationDocumentsMap,
} from "@/lib/admin-types";

export interface InstallationDocumentDefinition {
  readonly key: InstallationDocumentKey;
  readonly label: string;
  readonly shortLabel: string;
  readonly description: string;
}

export const MAX_FILES_PER_DOCUMENT = 2;
export const MAX_DOCUMENT_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB

export const ALLOWED_DOCUMENT_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
] as const;

export const ALLOWED_DOCUMENT_ACCEPT_ATTR =
  ".pdf,.jpg,.jpeg,.png,.webp,.heic,.heif,application/pdf,image/jpeg,image/png,image/webp,image/heic,image/heif";

const EXTENSION_TO_MIME: Readonly<Record<string, string>> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  heic: "image/heic",
  heif: "image/heif",
};

const ALLOWED_MIME_SET = new Set<string>(ALLOWED_DOCUMENT_MIME_TYPES);

export const INSTALLATION_DOCUMENT_DEFINITIONS: readonly InstallationDocumentDefinition[] =
  [
    {
      key: "cedula_identidad",
      label: "Cédula vigente de identidad (ambas caras)",
      shortLabel: "Cédula de identidad",
      description:
        "Copia legible por ambas caras. Puedes subir 1 PDF o hasta 2 fotos (frente y reverso).",
    },
    {
      key: "boleta_electrica",
      label: "Última boleta eléctrica de la propiedad",
      shortLabel: "Última boleta eléctrica",
      description:
        "Boleta reciente de la distribuidora donde se vea el número de cliente y dirección.",
    },
    {
      key: "dominio_propiedad",
      label: "Certificado de dominio vigente o autorización",
      shortLabel: "Dominio / contrato arriendo",
      description:
        "Certificado de dominio vigente; si es arrendatario, contrato de arriendo/comodato o autorización del propietario.",
    },
    {
      key: "poder_mandato",
      label: "Poder simple o mandato de representación",
      shortLabel: "Poder simple / mandato",
      description:
        "Documento firmado para gestionar tramitación ante la distribuidora y SEC.",
    },
    {
      key: "contrato_netbilling",
      label: "Contrato de conexión Netbilling firmado",
      shortLabel: "Contrato Netbilling",
      description:
        "Contrato de conexión e inyección a red firmado por el titular.",
    },
  ] as const;

export const INSTALLATION_DOCUMENT_MAP: Readonly<
  Record<InstallationDocumentKey, InstallationDocumentDefinition>
> = Object.fromEntries(
  INSTALLATION_DOCUMENT_DEFINITIONS.map((def) => [def.key, def]),
) as Record<InstallationDocumentKey, InstallationDocumentDefinition>;

const VALID_DOC_KEYS = new Set<string>(INSTALLATION_DOCUMENT_KEYS);

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function isValidInstallationDocumentKey(
  value: unknown,
): value is InstallationDocumentKey {
  return typeof value === "string" && VALID_DOC_KEYS.has(value);
}

export function createEmptyInstallationDocuments(): InstallationDocumentsMap {
  return {
    cedula_identidad: { key: "cedula_identidad", status: "pending", files: [] },
    boleta_electrica: { key: "boleta_electrica", status: "pending", files: [] },
    dominio_propiedad: {
      key: "dominio_propiedad",
      status: "pending",
      files: [],
    },
    poder_mandato: { key: "poder_mandato", status: "pending", files: [] },
    contrato_netbilling: {
      key: "contrato_netbilling",
      status: "pending",
      files: [],
    },
  };
}

function normalizeDocumentFile(raw: unknown): InstallationDocumentFile | null {
  if (!isRecord(raw)) return null;
  const id = typeof raw.id === "string" ? raw.id.trim() : "";
  const fileName = typeof raw.fileName === "string" ? raw.fileName.trim() : "";
  const storagePath =
    typeof raw.storagePath === "string" ? raw.storagePath.trim() : "";
  const mimeType =
    typeof raw.mimeType === "string" ? raw.mimeType.trim() : "application/pdf";
  const sizeBytes =
    typeof raw.sizeBytes === "number" &&
    Number.isFinite(raw.sizeBytes) &&
    raw.sizeBytes >= 0
      ? Math.round(raw.sizeBytes)
      : 0;
  const uploadedAt =
    typeof raw.uploadedAt === "string" && raw.uploadedAt.trim()
      ? raw.uploadedAt.trim()
      : new Date(0).toISOString();
  const uploadedByName =
    typeof raw.uploadedByName === "string" && raw.uploadedByName.trim()
      ? raw.uploadedByName.trim()
      : "Equipo Panelios";

  if (!id || !fileName || !storagePath) return null;

  return {
    id,
    fileName,
    storagePath,
    mimeType,
    sizeBytes,
    uploadedAt,
    uploadedByName,
  };
}

export function normalizeInstallationDocuments(
  raw: unknown,
): InstallationDocumentsMap {
  const base = createEmptyInstallationDocuments();
  if (!isRecord(raw)) return base;

  for (const key of INSTALLATION_DOCUMENT_KEYS) {
    const entry = raw[key];
    if (!isRecord(entry)) continue;

    const files = Array.isArray(entry.files)
      ? entry.files
          .map(normalizeDocumentFile)
          .filter((f): f is InstallationDocumentFile => f !== null)
          .slice(0, MAX_FILES_PER_DOCUMENT)
      : [];

    let status: InstallationDocumentStatus = "pending";
    if (entry.status === "needs_resubmission") {
      status = "needs_resubmission";
    } else if (entry.status === "uploaded" && files.length > 0) {
      status = "uploaded";
    } else if (files.length > 0) {
      status = "uploaded";
    }

    const rejectionReason =
      typeof entry.rejectionReason === "string" && entry.rejectionReason.trim()
        ? entry.rejectionReason.trim().slice(0, 400)
        : null;

    const updatedAt =
      typeof entry.updatedAt === "string" && entry.updatedAt.trim()
        ? entry.updatedAt.trim()
        : null;

    const updatedByName =
      typeof entry.updatedByName === "string" && entry.updatedByName.trim()
        ? entry.updatedByName.trim()
        : null;

    base[key] = {
      key,
      status,
      files,
      rejectionReason: status === "needs_resubmission" ? rejectionReason : null,
      updatedAt,
      updatedByName,
    };
  }

  return base;
}

export interface InstallationDocumentsSummary {
  readonly total: number;
  readonly uploadedCount: number;
  readonly needsResubmissionCount: number;
  readonly pendingCount: number;
  readonly completionPct: number;
}

export function summarizeInstallationDocuments(
  docs?: InstallationDocumentsMap | null,
): InstallationDocumentsSummary {
  const normalized = docs ?? createEmptyInstallationDocuments();
  let uploadedCount = 0;
  let needsResubmissionCount = 0;
  let pendingCount = 0;

  for (const key of INSTALLATION_DOCUMENT_KEYS) {
    const item = normalized[key];
    if (item.status === "uploaded" && item.files.length > 0) {
      uploadedCount += 1;
    } else if (item.status === "needs_resubmission") {
      needsResubmissionCount += 1;
    } else {
      pendingCount += 1;
    }
  }

  const total = INSTALLATION_DOCUMENT_KEYS.length;
  return {
    total,
    uploadedCount,
    needsResubmissionCount,
    pendingCount,
    completionPct: Math.round((uploadedCount / total) * 100),
  };
}

export function sanitizeDocumentFileName(rawName: string): string {
  const trimmed = rawName.trim();
  const base = trimmed.split(/[\\/]/).pop() ?? "documento";
  const cleaned = base
    .replace(/[\r\n\t<>:"|?*]+/g, "")
    .replace(/\s+/g, " ")
    .trim();
  return cleaned.slice(0, 140) || "documento";
}

export function resolveSafeFileExtension(
  fileName: string,
  mimeType: string,
): string | null {
  const lowerName = fileName.trim().toLowerCase();
  const dotIdx = lowerName.lastIndexOf(".");
  const ext = dotIdx >= 0 ? lowerName.slice(dotIdx + 1) : "";
  if (ext && EXTENSION_TO_MIME[ext]) {
    return ext === "jpeg" ? "jpg" : ext;
  }

  const cleanMime = mimeType.trim().toLowerCase();
  switch (cleanMime) {
    case "application/pdf":
      return "pdf";
    case "image/jpeg":
      return "jpg";
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "image/heic":
      return "heic";
    case "image/heif":
      return "heif";
    default:
      return null;
  }
}

export function resolveNormalizedMimeType(
  fileName: string,
  rawMimeType: string,
): string | null {
  const cleanMime = rawMimeType.trim().toLowerCase();
  if (ALLOWED_MIME_SET.has(cleanMime)) {
    return cleanMime;
  }
  const lowerName = fileName.trim().toLowerCase();
  const dotIdx = lowerName.lastIndexOf(".");
  const ext = dotIdx >= 0 ? lowerName.slice(dotIdx + 1) : "";
  return EXTENSION_TO_MIME[ext] ?? null;
}

export type DocumentUploadValidationResult =
  | { ok: true; mimeType: string; extension: string; safeFileName: string }
  | { ok: false; error: string };

export function validateDocumentUploadMeta(input: {
  readonly fileName: string;
  readonly mimeType: string;
  readonly sizeBytes: number;
  readonly existingFileCount: number;
}): DocumentUploadValidationResult {
  if (input.existingFileCount >= MAX_FILES_PER_DOCUMENT) {
    return {
      ok: false,
      error: `Este documento ya tiene el máximo de ${MAX_FILES_PER_DOCUMENT} archivos. Elimina uno antes de subir otro.`,
    };
  }

  if (!Number.isFinite(input.sizeBytes) || input.sizeBytes <= 0) {
    return {
      ok: false,
      error: "El archivo seleccionado está vacío.",
    };
  }

  if (input.sizeBytes > MAX_DOCUMENT_FILE_SIZE_BYTES) {
    return {
      ok: false,
      error: "El archivo supera el límite máximo de 10 MB.",
    };
  }

  const mimeType = resolveNormalizedMimeType(input.fileName, input.mimeType);
  const extension = resolveSafeFileExtension(input.fileName, input.mimeType);
  if (!mimeType || !extension) {
    return {
      ok: false,
      error: "Formato no permitido. Usa PDF, JPG, PNG, WebP o HEIC.",
    };
  }

  return {
    ok: true,
    mimeType,
    extension,
    safeFileName: sanitizeDocumentFileName(input.fileName),
  };
}

export function formatDocumentFileSize(sizeBytes: number): string {
  if (!Number.isFinite(sizeBytes) || sizeBytes <= 0) return "0 KB";
  if (sizeBytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(sizeBytes / 1024))} KB`;
  }
  return `${(sizeBytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`;
}

function isGenericAdminSenderName(name: string): boolean {
  const cleaned = name.trim();
  if (!cleaned) return true;
  return /\b(admin|super\s*admin|panelios|sistema|equipo)\b/i.test(cleaned);
}

export function formatDocumentResubmissionSender(workerName: string): {
  readonly introClause: string;
  readonly displayLabel: string;
} {
  const cleanWorker = workerName.trim();
  if (cleanWorker && !isGenericAdminSenderName(cleanWorker)) {
    return {
      introClause: `te escribe ${cleanWorker} de Panelios`,
      displayLabel: cleanWorker,
    };
  }
  return {
    introClause: "te escribimos desde el equipo de Panelios",
    displayLabel: "Equipo de proyectos Panelios",
  };
}

export function buildDocumentResubmissionWhatsappMessage(params: {
  readonly clientName: string;
  readonly workerName: string;
  readonly docLabel: string;
  readonly reason?: string | null;
}): string {
  const rawFirstName = params.clientName.trim().split(/\s+/)[0] || "";
  const firstClientName = rawFirstName
    ? `${rawFirstName.charAt(0).toLocaleUpperCase("es-CL")}${rawFirstName.slice(1)}`
    : "";
  const greeting = firstClientName ? `Hola ${firstClientName}, ` : "Hola, ";
  const sender = formatDocumentResubmissionSender(params.workerName);
  const cleanReason = (params.reason ?? "").trim();

  const detailLine = cleanReason
    ? `Necesitamos que nos vuelvas a enviar "${params.docLabel}", motivo: ${cleanReason}.`
    : `Necesitamos que nos vuelvas a enviar "${params.docLabel}" para poder avanzar con el trámite de tu instalación solar.`;

  return `${greeting}${sender.introClause}. ${detailLine} Apenas lo tengas nos lo puedes enviar por aquí o por correo. ¡Muchas gracias!`;
}

export function buildDocumentResubmissionWhatsappUrl(
  rawPhone: string,
  message: string,
): string | null {
  const digits = rawPhone.replace(/\D/g, "");
  if (digits.length < 8) return null;
  const normalizedPhone = digits.startsWith("56")
    ? digits
    : digits.length === 9 && digits.startsWith("9")
      ? `56${digits}`
      : digits.length === 8
        ? `569${digits}`
        : digits;
  return `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(message)}`;
}
