"use client";

import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  ExternalLink,
  FileImage,
  FileText,
  FolderCheck,
  Mail,
  MessageCircle,
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import type {
  InstallationDocumentKey,
  NormalizedQuote,
} from "@/lib/admin-types";
import {
  ALLOWED_DOCUMENT_ACCEPT_ATTR,
  INSTALLATION_DOCUMENT_DEFINITIONS,
  MAX_FILES_PER_DOCUMENT,
  buildDocumentResubmissionWhatsappMessage,
  buildDocumentResubmissionWhatsappUrl,
  formatDocumentFileSize,
  normalizeInstallationDocuments,
  summarizeInstallationDocuments,
  validateDocumentUploadMeta,
} from "@/lib/installation-documents-logic";

export interface AdminInstallationDocsModalProps {
  quote: NormalizedQuote | null;
  currentUserName: string;
  formatDateTime: (iso: string) => string;
  onClose: () => void;
  onQuoteUpdated: (updated: NormalizedQuote) => void;
}

interface UploadProgressState {
  fileName: string;
  percent: number;
  phase: "uploading" | "completed";
}

interface CardFeedback {
  tone: "success" | "error";
  message: string;
}

function uploadFileWithProgress(
  url: string,
  formData: FormData,
  onProgress: (percent: number) => void,
): Promise<{ ok: boolean; quote?: NormalizedQuote; error?: string }> {
  return new Promise((resolve) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", url, true);
    xhr.withCredentials = true;

    xhr.upload.onprogress = (event) => {
      if (event.lengthComputable && event.total > 0) {
        const pct = Math.min(99, Math.round((event.loaded / event.total) * 100));
        onProgress(pct);
      }
    };

    xhr.onload = () => {
      try {
        const parsed = JSON.parse(xhr.responseText) as {
          ok?: boolean;
          quote?: NormalizedQuote;
          error?: string;
        };
        if (xhr.status >= 200 && xhr.status < 300 && parsed.ok && parsed.quote) {
          onProgress(100);
          resolve({ ok: true, quote: parsed.quote });
        } else {
          resolve({
            ok: false,
            error:
              parsed.error ??
              "No fue posible subir el archivo. Inténtalo nuevamente.",
          });
        }
      } catch {
        resolve({
          ok: false,
          error: "Respuesta inesperada del servidor al subir el archivo.",
        });
      }
    };

    xhr.onerror = () => {
      resolve({
        ok: false,
        error: "Error de conexión al subir el archivo.",
      });
    };

    xhr.send(formData);
  });
}

export function AdminInstallationDocsModal({
  quote,
  currentUserName,
  formatDateTime,
  onClose,
  onQuoteUpdated,
}: AdminInstallationDocsModalProps) {
  const [mounted, setMounted] = useState(false);
  const [uploadProgress, setUploadProgress] = useState<
    Partial<Record<InstallationDocumentKey, UploadProgressState>>
  >({});
  const [dragOverKey, setDragOverKey] =
    useState<InstallationDocumentKey | null>(null);
  const [resubmitEditorKey, setResubmitEditorKey] =
    useState<InstallationDocumentKey | null>(null);
  const [resubmitReasonDraft, setResubmitReasonDraft] = useState("");
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [notifyingKey, setNotifyingKey] =
    useState<InstallationDocumentKey | null>(null);
  const [cardFeedback, setCardFeedback] = useState<
    Partial<Record<InstallationDocumentKey, CardFeedback>>
  >({});

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const fileInputRefs = useRef<
    Partial<Record<InstallationDocumentKey, HTMLInputElement | null>>
  >({});

  useEffect(() => {
    setMounted(true);
  }, []);

  const quoteId = quote?.id ?? null;

  useEffect(() => {
    setUploadProgress({});
    setDragOverKey(null);
    setResubmitEditorKey(null);
    setResubmitReasonDraft("");
    setBusyKey(null);
    setNotifyingKey(null);
    setCardFeedback({});
  }, [quoteId]);

  useEffect(() => {
    if (!quoteId) return;
    closeBtnRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [quoteId, onClose]);

  if (!quote || !mounted) return null;

  const docs = normalizeInstallationDocuments(quote.installationDocuments);
  const summary = summarizeInstallationDocuments(docs);

  function setFeedbackFor(
    key: InstallationDocumentKey,
    feedback: CardFeedback | null,
  ) {
    setCardFeedback((prev) => {
      const next = { ...prev };
      if (!feedback) {
        delete next[key];
      } else {
        next[key] = feedback;
      }
      return next;
    });
  }

  async function handleSelectFile(
    docKey: InstallationDocumentKey,
    file: File | null,
  ) {
    if (!file || !quote) return;

    const currentFilesCount = docs[docKey].files.length;
    const validation = validateDocumentUploadMeta({
      fileName: file.name,
      mimeType: file.type,
      sizeBytes: file.size,
      existingFileCount: currentFilesCount,
    });

    if (!validation.ok) {
      setFeedbackFor(docKey, { tone: "error", message: validation.error });
      return;
    }

    setFeedbackFor(docKey, null);
    setUploadProgress((prev) => ({
      ...prev,
      [docKey]: { fileName: file.name, percent: 5, phase: "uploading" },
    }));

    const formData = new FormData();
    formData.append("docKey", docKey);
    formData.append("file", file);

    const result = await uploadFileWithProgress(
      `/api/admin/instalaciones/${encodeURIComponent(quote.id)}/documentos`,
      formData,
      (percent) => {
        setUploadProgress((prev) => ({
          ...prev,
          [docKey]: {
            fileName: file.name,
            percent,
            phase: percent >= 100 ? "completed" : "uploading",
          },
        }));
      },
    );

    if (result.ok && result.quote) {
      onQuoteUpdated(result.quote);
      setUploadProgress((prev) => ({
        ...prev,
        [docKey]: { fileName: file.name, percent: 100, phase: "completed" },
      }));
      setFeedbackFor(docKey, {
        tone: "success",
        message: `Archivo "${file.name}" subido correctamente.`,
      });
      window.setTimeout(() => {
        setUploadProgress((prev) => {
          const next = { ...prev };
          if (next[docKey]?.phase === "completed") {
            delete next[docKey];
          }
          return next;
        });
      }, 1800);
    } else {
      setUploadProgress((prev) => {
        const next = { ...prev };
        delete next[docKey];
        return next;
      });
      setFeedbackFor(docKey, {
        tone: "error",
        message: result.error ?? "No fue posible subir el archivo.",
      });
    }
  }

  async function handleMarkResubmit(docKey: InstallationDocumentKey) {
    if (!quote) return;
    setBusyKey(docKey);
    setFeedbackFor(docKey, null);

    try {
      const response = await fetch(
        `/api/admin/instalaciones/${encodeURIComponent(quote.id)}/documentos`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "mark_resubmit",
            docKey,
            reason: resubmitReasonDraft.trim(),
          }),
        },
      );
      const payload = (await response.json()) as {
        ok?: boolean;
        quote?: NormalizedQuote;
        error?: string;
      };
      if (!response.ok || !payload.ok || !payload.quote) {
        setFeedbackFor(docKey, {
          tone: "error",
          message:
            payload.error ??
            "No fue posible marcar el documento para reenvío.",
        });
        return;
      }

      onQuoteUpdated(payload.quote);
      setResubmitEditorKey(null);
      setResubmitReasonDraft("");
      setFeedbackFor(docKey, {
        tone: "success",
        message:
          "Documento marcado como «No cumple · Reenviar» y registrado en Bitácora.",
      });
    } catch {
      setFeedbackFor(docKey, {
        tone: "error",
        message: "Error de conexión al actualizar el estado del documento.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleMarkValid(docKey: InstallationDocumentKey) {
    if (!quote) return;
    setBusyKey(docKey);
    setFeedbackFor(docKey, null);

    try {
      const response = await fetch(
        `/api/admin/instalaciones/${encodeURIComponent(quote.id)}/documentos`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "mark_valid", docKey }),
        },
      );
      const payload = (await response.json()) as {
        ok?: boolean;
        quote?: NormalizedQuote;
        error?: string;
      };
      if (!response.ok || !payload.ok || !payload.quote) {
        setFeedbackFor(docKey, {
          tone: "error",
          message:
            payload.error ?? "No fue posible marcar el documento como conforme.",
        });
        return;
      }

      onQuoteUpdated(payload.quote);
      const updatedDoc =
        payload.quote.installationDocuments?.[docKey];
      setFeedbackFor(docKey, {
        tone: "success",
        message:
          updatedDoc && updatedDoc.files.length > 0
            ? "Estado actualizado a conforme."
            : "Alerta eliminada; el documento volvió a pendiente.",
      });
    } catch {
      setFeedbackFor(docKey, {
        tone: "error",
        message: "Error de conexión al actualizar el estado.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  async function handleNotifyEmail(
    docKey: InstallationDocumentKey,
    reason?: string | null,
  ) {
    if (!quote) return;
    setNotifyingKey(docKey);
    setFeedbackFor(docKey, null);

    try {
      const response = await fetch(
        `/api/admin/instalaciones/${encodeURIComponent(quote.id)}/documentos`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            action: "notify_email",
            docKey,
            reason: reason ?? "",
          }),
        },
      );
      const payload = (await response.json()) as {
        ok?: boolean;
        quote?: NormalizedQuote;
        error?: string;
      };
      if (!response.ok || !payload.ok) {
        setFeedbackFor(docKey, {
          tone: "error",
          message:
            payload.error ?? "No fue posible enviar el correo al cliente.",
        });
        return;
      }

      if (payload.quote) {
        onQuoteUpdated(payload.quote);
      }
      setFeedbackFor(docKey, {
        tone: "success",
        message: `Aviso enviado por correo a ${quote.email}.`,
      });
    } catch {
      setFeedbackFor(docKey, {
        tone: "error",
        message: "Error de conexión al enviar el correo al cliente.",
      });
    } finally {
      setNotifyingKey(null);
    }
  }

  async function handleDeleteFile(
    docKey: InstallationDocumentKey,
    fileId: string,
  ) {
    if (!quote) return;
    setBusyKey(fileId);
    setFeedbackFor(docKey, null);

    try {
      const response = await fetch(
        `/api/admin/instalaciones/${encodeURIComponent(quote.id)}/documentos/${encodeURIComponent(fileId)}`,
        { method: "DELETE" },
      );
      const payload = (await response.json()) as {
        ok?: boolean;
        quote?: NormalizedQuote;
        error?: string;
      };
      if (!response.ok || !payload.ok || !payload.quote) {
        setFeedbackFor(docKey, {
          tone: "error",
          message: payload.error ?? "No fue posible eliminar el archivo.",
        });
        return;
      }
      onQuoteUpdated(payload.quote);
      setFeedbackFor(docKey, {
        tone: "success",
        message: "Archivo eliminado de la carpeta.",
      });
    } catch {
      setFeedbackFor(docKey, {
        tone: "error",
        message: "Error de conexión al eliminar el archivo.",
      });
    } finally {
      setBusyKey(null);
    }
  }

  return createPortal(
    <div className="pnl-timeline-modal-root" role="presentation">
      <div
        className="pnl-timeline-modal-backdrop"
        aria-hidden="true"
        onMouseDown={onClose}
      />
      <div
        className="pnl-docs-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pnl-docs-modal-title"
        data-installation-docs-modal="true"
      >
        {/* Cabecera fija con progreso global */}
        <header className="pnl-docs-modal-header">
          <div className="pnl-docs-modal-header-top">
            <div className="pnl-docs-modal-title-group">
              <div className="pnl-docs-modal-icon">
                <FolderCheck size={20} aria-hidden="true" />
              </div>
              <div>
                <h2 id="pnl-docs-modal-title" className="pnl-docs-modal-title">
                  Documentos del cliente
                </h2>
                <p className="pnl-docs-modal-sub">
                  <strong>{quote.nombre || "Sin nombre"}</strong> · {quote.id}
                  {quote.comuna ? ` · ${quote.comuna}` : ""}
                </p>
              </div>
            </div>

            <button
              ref={closeBtnRef}
              type="button"
              className="pnl-drawer-close"
              aria-label="Cerrar documentos del cliente"
              onClick={onClose}
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>

          <div className="pnl-docs-summary-bar">
            <div className="pnl-docs-summary-meta">
              <span className="pnl-docs-summary-count tabular-num">
                <strong>
                  {summary.uploadedCount} de {summary.total}
                </strong>{" "}
                documentos conformes
              </span>
              <div className="pnl-docs-summary-pills">
                {summary.needsResubmissionCount > 0 && (
                  <span className="pnl-doc-status-pill is-resubmit tabular-num">
                    <AlertTriangle size={13} aria-hidden="true" />
                    {summary.needsResubmissionCount}{" "}
                    {summary.needsResubmissionCount === 1
                      ? "por reenviar"
                      : "por reenviar"}
                  </span>
                )}
                <span className="pnl-docs-summary-pct tabular-num">
                  {summary.completionPct}%
                </span>
              </div>
            </div>
            <div
              className="pnl-docs-progress-track"
              role="progressbar"
              aria-valuenow={summary.completionPct}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-label="Progreso de documentación del cliente"
            >
              <div
                className={`pnl-docs-progress-fill${
                  summary.uploadedCount === summary.total ? " is-complete" : ""
                }`}
                style={{ width: `${summary.completionPct}%` }}
              />
            </div>
          </div>
        </header>

        {/* Cuerpo con los 5 documentos obligatorios */}
        <div className="pnl-docs-modal-body">
          {INSTALLATION_DOCUMENT_DEFINITIONS.map((def) => {
            const record = docs[def.key];
            const progress = uploadProgress[def.key];
            const feedback = cardFeedback[def.key];
            const isUploading = progress?.phase === "uploading";
            const canUploadMore =
              record.files.length < MAX_FILES_PER_DOCUMENT && !isUploading;
            const isResubmit = record.status === "needs_resubmission";
            const isUploaded =
              record.status === "uploaded" && record.files.length > 0;
            const isEditingResubmit = resubmitEditorKey === def.key;

            const waMessage = buildDocumentResubmissionWhatsappMessage({
              clientName: quote.nombre,
              workerName: currentUserName,
              docLabel: def.label,
              reason: record.rejectionReason,
            });
            const waUrl = buildDocumentResubmissionWhatsappUrl(
              quote.telefono,
              waMessage,
            );
            const hasClientEmail = Boolean(
              quote.email && quote.email.includes("@"),
            );

            return (
              <article
                key={def.key}
                className={`pnl-doc-card${
                  isResubmit
                    ? " is-resubmit"
                    : isUploaded
                      ? " is-uploaded"
                      : ""
                }`}
                data-doc-key={def.key}
                data-doc-status={record.status}
              >
                <div className="pnl-doc-card-head">
                  <div className="pnl-doc-card-info">
                    <h3 className="pnl-doc-card-title">{def.label}</h3>
                    <p className="pnl-doc-card-desc">{def.description}</p>
                  </div>

                  <div className="pnl-doc-card-status-col">
                    {isUploaded ? (
                      <span className="pnl-doc-status-pill is-uploaded">
                        <CheckCircle2 size={14} aria-hidden="true" />
                        Subido
                      </span>
                    ) : isResubmit ? (
                      <span className="pnl-doc-status-pill is-resubmit">
                        <AlertTriangle size={14} aria-hidden="true" />
                        No cumple · Reenviar
                      </span>
                    ) : (
                      <span className="pnl-doc-status-pill is-pending">
                        Pendiente
                      </span>
                    )}
                  </div>
                </div>

                {/* Alerta amarilla cuando no cumple requisitos + acciones WhatsApp / Correo */}
                {isResubmit && (
                  <div className="pnl-doc-resubmit-banner" role="status">
                    <div className="pnl-doc-resubmit-banner-text">
                      <AlertTriangle size={16} aria-hidden="true" />
                      <div>
                        <strong>Debe volver a ser enviado por el cliente</strong>
                        {record.rejectionReason && (
                          <p className="pnl-doc-resubmit-reason">
                            Motivo: {record.rejectionReason}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="pnl-doc-resubmit-actions">
                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="pnl-doc-notify-btn is-whatsapp"
                        >
                          <MessageCircle size={14} aria-hidden="true" />
                          <span>Avisar por WhatsApp</span>
                        </a>
                      )}

                      {hasClientEmail && (
                        <button
                          type="button"
                          className="pnl-doc-notify-btn is-email"
                          disabled={notifyingKey === def.key}
                          aria-busy={notifyingKey === def.key}
                          onClick={() =>
                            void handleNotifyEmail(
                              def.key,
                              record.rejectionReason,
                            )
                          }
                        >
                          <Mail size={14} aria-hidden="true" />
                          <span>
                            {notifyingKey === def.key
                              ? "Enviando correo..."
                              : "Avisar por correo"}
                          </span>
                        </button>
                      )}

                      <button
                        type="button"
                        className="pnl-doc-subtle-btn"
                        disabled={busyKey === def.key}
                        onClick={() => void handleMarkValid(def.key)}
                      >
                        {record.files.length > 0
                          ? "Marcar conforme"
                          : "Quitar alerta (Pendiente)"}
                      </button>
                    </div>
                  </div>
                )}

                {/* Lista de archivos subidos (hasta 2 por ítem) */}
                {record.files.length > 0 && (
                  <ul
                    className="pnl-doc-files-list"
                    aria-label={`Archivos subidos para ${def.shortLabel}`}
                  >
                    {record.files.map((file) => {
                      const isImage = file.mimeType.startsWith("image/");
                      const fileUrl = `/api/admin/instalaciones/${encodeURIComponent(
                        quote.id,
                      )}/documentos/${encodeURIComponent(file.id)}`;
                      const isDeleting = busyKey === file.id;

                      return (
                        <li key={file.id} className="pnl-doc-file-row">
                          <div className="pnl-doc-file-meta">
                            <span className="pnl-doc-file-icon" aria-hidden="true">
                              {isImage ? (
                                <FileImage size={16} />
                              ) : (
                                <FileText size={16} />
                              )}
                            </span>
                            <div className="pnl-doc-file-text">
                              <span className="pnl-doc-file-name">
                                {file.fileName}
                              </span>
                              <span className="pnl-doc-file-sub tabular-num">
                                {formatDocumentFileSize(file.sizeBytes)} ·{" "}
                                {file.uploadedByName} ·{" "}
                                {formatDateTime(file.uploadedAt)}
                              </span>
                            </div>
                          </div>

                          <div className="pnl-doc-file-actions">
                            <a
                              href={fileUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="pnl-doc-file-btn"
                              title="Abrir archivo en pestaña nueva"
                              aria-label={`Ver ${file.fileName}`}
                            >
                              <ExternalLink size={15} aria-hidden="true" />
                            </a>
                            <a
                              href={`${fileUrl}?download=1`}
                              className="pnl-doc-file-btn"
                              title="Descargar archivo"
                              aria-label={`Descargar ${file.fileName}`}
                            >
                              <Download size={15} aria-hidden="true" />
                            </a>
                            <button
                              type="button"
                              className="pnl-doc-file-btn is-danger"
                              title="Eliminar archivo"
                              aria-label={`Eliminar ${file.fileName}`}
                              disabled={isDeleting}
                              onClick={() =>
                                void handleDeleteFile(def.key, file.id)
                              }
                            >
                              <Trash2 size={15} aria-hidden="true" />
                            </button>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {/* Barra de progreso en vivo durante y al finalizar la carga */}
                {progress && (
                  <div
                    className={`pnl-doc-upload-progress${
                      progress.phase === "completed" ? " is-done" : ""
                    }`}
                    role="status"
                    aria-live="polite"
                  >
                    <div className="pnl-doc-upload-progress-head">
                      <span className="pnl-doc-upload-progress-name">
                        {progress.phase === "completed"
                          ? `Completado: ${progress.fileName}`
                          : `Subiendo ${progress.fileName}...`}
                      </span>
                      <strong className="pnl-doc-upload-progress-pct tabular-num">
                        {progress.percent}%
                      </strong>
                    </div>
                    <div
                      className="pnl-doc-upload-track"
                      role="progressbar"
                      aria-valuenow={progress.percent}
                      aria-valuemin={0}
                      aria-valuemax={100}
                    >
                      <div
                        className="pnl-doc-upload-fill"
                        style={{ width: `${progress.percent}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Zona de carga Drag & Drop / Selector */}
                {canUploadMore && (
                  <div
                    className={`pnl-doc-dropzone${
                      dragOverKey === def.key ? " is-dragover" : ""
                    }`}
                    onDragOver={(event) => {
                      event.preventDefault();
                      if (dragOverKey !== def.key) setDragOverKey(def.key);
                    }}
                    onDragLeave={() => {
                      if (dragOverKey === def.key) setDragOverKey(null);
                    }}
                    onDrop={(event) => {
                      event.preventDefault();
                      setDragOverKey(null);
                      const droppedFile = event.dataTransfer.files?.[0] ?? null;
                      void handleSelectFile(def.key, droppedFile);
                    }}
                    onClick={() => fileInputRefs.current[def.key]?.click()}
                    role="button"
                    tabIndex={0}
                    aria-label={`Subir archivo para ${def.label}`}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" || event.key === " ") {
                        event.preventDefault();
                        fileInputRefs.current[def.key]?.click();
                      }
                    }}
                  >
                    <input
                      ref={(el) => {
                        fileInputRefs.current[def.key] = el;
                      }}
                      type="file"
                      accept={ALLOWED_DOCUMENT_ACCEPT_ATTR}
                      className="pnl-sr-only"
                      onChange={(event) => {
                        const chosen = event.target.files?.[0] ?? null;
                        event.target.value = "";
                        void handleSelectFile(def.key, chosen);
                      }}
                    />
                    <UploadCloud size={18} aria-hidden="true" />
                    <div className="pnl-doc-dropzone-copy">
                      <strong>
                        {record.files.length === 0
                          ? "Arrastra un archivo aquí o haz clic para subir"
                          : "Agregar segundo archivo (ej. cara trasera)"}
                      </strong>
                      <span>
                        PDF, JPG, PNG, WebP o HEIC · Máx. 10 MB (
                        {record.files.length}/{MAX_FILES_PER_DOCUMENT})
                      </span>
                    </div>
                  </div>
                )}

                {/* Acción para marcar "No cumple requisitos" con motivo opcional */}
                {!isResubmit && (
                  <div className="pnl-doc-card-footer">
                    {!isEditingResubmit ? (
                      <button
                        type="button"
                        className="pnl-doc-flag-btn"
                        onClick={() => {
                          setResubmitEditorKey(def.key);
                          setResubmitReasonDraft(record.rejectionReason ?? "");
                        }}
                      >
                        <AlertTriangle size={14} aria-hidden="true" />
                        <span>Marcar no cumple requisitos</span>
                      </button>
                    ) : (
                      <div className="pnl-doc-resubmit-form">
                        <label
                          htmlFor={`pnl-resubmit-reason-${def.key}`}
                          className="pnl-doc-resubmit-label"
                        >
                          Motivo para el cliente (opcional)
                        </label>
                        <input
                          id={`pnl-resubmit-reason-${def.key}`}
                          type="text"
                          className="pnl-text-input pnl-doc-resubmit-input"
                          maxLength={400}
                          value={resubmitReasonDraft}
                          onChange={(e) =>
                            setResubmitReasonDraft(e.target.value)
                          }
                          placeholder="Ej: Falta cara trasera de la cédula o boleta ilegible..."
                        />
                        <div className="pnl-doc-resubmit-form-actions">
                          <button
                            type="button"
                            className="pnl-doc-confirm-resubmit-btn"
                            disabled={busyKey === def.key}
                            onClick={() => void handleMarkResubmit(def.key)}
                          >
                            {busyKey === def.key
                              ? "Guardando..."
                              : "Confirmar · Solicitar reenvío"}
                          </button>
                          <button
                            type="button"
                            className="pnl-doc-subtle-btn"
                            onClick={() => {
                              setResubmitEditorKey(null);
                              setResubmitReasonDraft("");
                            }}
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {feedback && (
                  <p
                    className={`pnl-doc-feedback ${
                      feedback.tone === "error" ? "is-error" : "is-success"
                    }`}
                    role={feedback.tone === "error" ? "alert" : "status"}
                  >
                    {feedback.message}
                  </p>
                )}
              </article>
            );
          })}
        </div>
      </div>
    </div>,
    document.body,
  );
}
