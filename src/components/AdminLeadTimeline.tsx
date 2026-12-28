"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  ArrowRightLeft,
  CalendarCheck,
  FileCheck2,
  FilePenLine,
  FilePlus2,
  FolderCheck,
  MessageCircle,
  Save,
  StickyNote,
  Trash2,
  Wrench,
  X,
} from "lucide-react";
import {
  buildUnifiedQuoteTimeline,
  computeQuoteComparisonDiff,
  isTimelineItemUnreadForUser,
  type QuoteTimelineFilter,
} from "@/lib/admin-quotes-logic";

type TimelineTabId = QuoteTimelineFilter | "comparison";
import type {
  AdminRole,
  NormalizedQuote,
  QuoteActivityType,
} from "@/lib/admin-types";

export interface TimelineActionResult {
  ok: boolean;
  error?: string;
}

export interface AdminLeadTimelineModalProps {
  quote: NormalizedQuote | null;
  currentUserId?: string;
  currentUserRole?: AdminRole;
  seenAtSnapshot?: string | null;
  formatDateTime: (iso: string) => string;
  onClose: () => void;
  onAddNote: (quoteId: string, noteText: string) => Promise<TimelineActionResult>;
  onDeleteNote?: (
    quoteId: string,
    noteId: string,
  ) => Promise<TimelineActionResult>;
  onEditFinalProposal?: (quote: NormalizedQuote) => void;
}

interface ModalFeedback {
  tone: "success" | "error";
  message: string;
}

function renderActivityIcon(type: QuoteActivityType) {
  switch (type) {
    case "status_changed":
      return <ArrowRightLeft size={14} aria-hidden="true" />;
    case "installed_at_changed":
      return <CalendarCheck size={14} aria-hidden="true" />;
    case "whatsapp_contact":
      return <MessageCircle size={14} aria-hidden="true" />;
    case "maintenance_logged":
      return <Wrench size={14} aria-hidden="true" />;
    case "note_added":
      return <StickyNote size={14} aria-hidden="true" />;
    case "note_deleted":
      return <Trash2 size={14} aria-hidden="true" />;
    case "final_proposal_updated":
      return <FileCheck2 size={14} aria-hidden="true" />;
    case "documents_updated":
      return <FolderCheck size={14} aria-hidden="true" />;
    case "created":
    default:
      return <FilePlus2 size={14} aria-hidden="true" />;
  }
}

export function AdminLeadTimelineModal({
  quote,
  currentUserId,
  currentUserRole = "Admin",
  seenAtSnapshot = null,
  formatDateTime,
  onClose,
  onAddNote,
  onDeleteNote,
  onEditFinalProposal,
}: AdminLeadTimelineModalProps) {
  const [draftNote, setDraftNote] = useState("");
  const [filter, setFilter] = useState<TimelineTabId>("all");
  const [isSaving, setIsSaving] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingNoteId, setDeletingNoteId] = useState<string | null>(null);
  const [modalFeedback, setModalFeedback] = useState<ModalFeedback | null>(null);

  const closeBtnRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  const quoteId = quote?.id ?? null;
  const canDeleteNotes = currentUserRole === "Super Admin" && Boolean(onDeleteNote);

  useEffect(() => {
    setDraftNote("");
    setFilter("all");
    setIsSaving(false);
    setConfirmDeleteId(null);
    setDeletingNoteId(null);
    setModalFeedback(null);
  }, [quoteId]);

  useEffect(() => {
    if (!quoteId) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    closeBtnRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        event.preventDefault();
        event.stopImmediatePropagation();
        onClose();
      }
    }

    window.addEventListener("keydown", handleKeyDown, true);
    return () => {
      window.removeEventListener("keydown", handleKeyDown, true);
      if (
        previousFocusRef.current &&
        document.contains(previousFocusRef.current)
      ) {
        previousFocusRef.current.focus();
      }
    };
  }, [quoteId, onClose]);

  const allItems = useMemo(
    () => (quote ? buildUnifiedQuoteTimeline(quote, "all") : []),
    [quote],
  );
  const notesItems = useMemo(
    () => (quote ? buildUnifiedQuoteTimeline(quote, "notes") : []),
    [quote],
  );
  const changesItems = useMemo(
    () => (quote ? buildUnifiedQuoteTimeline(quote, "changes") : []),
    [quote],
  );
  const diffRows = useMemo(
    () => (quote ? computeQuoteComparisonDiff(quote) : []),
    [quote],
  );

  if (!quote || typeof document === "undefined") {
    return null;
  }

  const currentQuoteId = quote.id;
  const visibleItems =
    filter === "notes"
      ? notesItems
      : filter === "changes"
        ? changesItems
        : allItems;

  async function handleSubmitNote() {
    if (isSaving) return;
    const trimmed = draftNote.trim();
    if (!trimmed) {
      setModalFeedback({
        tone: "error",
        message: "Escribe una nota antes de agregarla a la bitácora.",
      });
      return;
    }

    setIsSaving(true);
    setModalFeedback(null);

    const result = await onAddNote(currentQuoteId, trimmed);
    setIsSaving(false);

    if (result.ok) {
      setDraftNote("");
      setModalFeedback({
        tone: "success",
        message: "Nota agregada a la bitácora.",
      });
    } else {
      setModalFeedback({
        tone: "error",
        message:
          result.error ??
          "No fue posible guardar la nota interna. Tu texto fue conservado.",
      });
    }
  }

  async function handleConfirmDelete(noteId: string) {
    if (!onDeleteNote || deletingNoteId) return;
    setDeletingNoteId(noteId);
    setModalFeedback(null);

    const result = await onDeleteNote(currentQuoteId, noteId);
    setDeletingNoteId(null);
    setConfirmDeleteId(null);

    if (result.ok) {
      setModalFeedback({
        tone: "success",
        message: "Nota eliminada y registrada en el historial de cambios.",
      });
    } else {
      setModalFeedback({
        tone: "error",
        message: result.error ?? "No fue posible eliminar la nota.",
      });
    }
  }

  const filterOptions: Array<{
    id: TimelineTabId;
    label: string;
    count: number;
  }> = [
    { id: "all", label: "Todo", count: allItems.length },
    { id: "notes", label: "Solo notas", count: notesItems.length },
    { id: "changes", label: "Solo cambios", count: changesItems.length },
    {
      id: "comparison",
      label: "Coti. vs Prop. final",
      count: diffRows.length,
    },
  ];

  return createPortal(
    <div
      className="pnl-timeline-modal-root"
      data-timeline-modal={quote.id}
    >
      <div
        className="pnl-timeline-modal-backdrop"
        aria-hidden="true"
        onClick={onClose}
      />
      <div
        className="pnl-timeline-modal-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby="pnl-timeline-modal-title"
      >
        <header className="pnl-timeline-modal-header">
          <div className="pnl-timeline-modal-heading">
            <span className="pnl-drawer-folio tabular-num">{quote.id}</span>
            <h2
              id="pnl-timeline-modal-title"
              className="pnl-timeline-modal-title"
            >
              Bitácora y cambios — {quote.nombre || "Cliente sin nombre"}
            </h2>
            <p className="pnl-timeline-modal-subtitle">
              {quote.sistema} · {quote.comuna || "Sin comuna"} · Estado actual:{" "}
              <strong>{quote.status}</strong>
            </p>
          </div>

          <button
            ref={closeBtnRef}
            type="button"
            className="pnl-drawer-close-btn"
            aria-label="Cerrar bitácora y cambios"
            onClick={onClose}
          >
            <X size={18} aria-hidden="true" />
          </button>
        </header>

        <div className="pnl-timeline-modal-body">
          {modalFeedback && (
            <div
              className={`pnl-admin-feedback ${
                modalFeedback.tone === "error" ? "is-error" : "is-info"
              }`}
              role={modalFeedback.tone === "error" ? "alert" : "status"}
              aria-live={
                modalFeedback.tone === "error" ? "assertive" : "polite"
              }
            >
              <span>{modalFeedback.message}</span>
            </div>
          )}

          <div className="pnl-timeline-composer">
            <label
              htmlFor="pnl-timeline-modal-notes"
              className="pnl-drawer-notes-label"
            >
              Notas internas del equipo
            </label>
            <textarea
              id="pnl-timeline-modal-notes"
              className="pnl-drawer-textarea"
              rows={3}
              value={draftNote}
              onChange={(event) => {
                setDraftNote(event.target.value);
                if (modalFeedback?.tone === "error") setModalFeedback(null);
              }}
              onKeyDown={(event) => {
                if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
                  event.preventDefault();
                  void handleSubmitNote();
                }
              }}
              placeholder="Anota llamadas realizadas, observaciones del techo o próximos pasos comerciales..."
            />
            <div className="pnl-drawer-notes-actions">
              {onEditFinalProposal && (
                <button
                  type="button"
                  className="pnl-admin-secondary-btn"
                  onClick={() => onEditFinalProposal(quote)}
                >
                  <FilePenLine size={16} aria-hidden="true" />
                  <span>Editar cotización final</span>
                </button>
              )}

              <button
                type="button"
                className="pnl-admin-primary-btn"
                disabled={isSaving}
                aria-busy={isSaving}
                onClick={() => void handleSubmitNote()}
              >
                <Save size={16} aria-hidden="true" />
                <span>{isSaving ? "Guardando..." : "Agregar nota"}</span>
              </button>
            </div>
          </div>

          <div className="pnl-timeline-modal-feed-head">
            <div
              className="pnl-timeline-filters"
              role="tablist"
              aria-label="Filtrar bitácora y cambios"
            >
              {filterOptions.map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  role="tab"
                  aria-selected={filter === opt.id}
                  className={`pnl-timeline-filter-pill${
                    filter === opt.id ? " is-active" : ""
                  }`}
                  onClick={() => setFilter(opt.id)}
                >
                  <span>{opt.label}</span>
                  <span className="pnl-timeline-filter-count tabular-num">
                    {opt.count}
                  </span>
                </button>
              ))}
            </div>

            <span className="pnl-timeline-order-hint">
              {filter === "comparison"
                ? "Solo campos modificados"
                : "Más reciente arriba"}
            </span>
          </div>

          {filter === "comparison" ? (
            <div
              className="pnl-comparison-panel"
              data-timeline-comparison="true"
            >
              {quote.finalProposal?.origin === "manual" ? (
                <p className="pnl-timeline-empty">
                  Este proyecto fue creado manualmente (boca a boca), por lo que
                  no tiene una cotización inicial web para comparar.
                </p>
              ) : !quote.finalProposal ? (
                <p className="pnl-timeline-empty">
                  Aún no existe una propuesta final guardada para comparar con
                  la cotización inicial. Usa{" "}
                  <strong>Editar cotización final</strong> para registrar los
                  ajustes definitivos.
                </p>
              ) : diffRows.length === 0 ? (
                <p className="pnl-timeline-empty">
                  La propuesta final mantiene exactamente los mismos valores que
                  la cotización inicial.
                </p>
              ) : (
                <>
                  <div className="pnl-comparison-meta">
                    <span className="pnl-comparison-status-pill">
                      {quote.finalProposal.status === "final"
                        ? "Propuesta final generada"
                        : "Borrador guardado"}
                    </span>
                    <span className="pnl-comparison-summary tabular-num">
                      {diffRows.length}{" "}
                      {diffRows.length === 1
                        ? "elemento modificado"
                        : "elementos modificados"}
                    </span>
                  </div>

                  <div className="pnl-comparison-table-wrap">
                    <table
                      className="pnl-comparison-table"
                      aria-label="Comparativa entre cotización inicial y propuesta final"
                    >
                      <thead>
                        <tr>
                          <th scope="col">Elemento</th>
                          <th scope="col">Cotización inicial</th>
                          <th scope="col">Propuesta final</th>
                        </tr>
                      </thead>
                      <tbody>
                        {diffRows.map((row) => (
                          <tr key={row.id} data-diff-field={row.id}>
                            <td className="pnl-comparison-field">
                              {row.label}
                            </td>
                            <td className="pnl-comparison-initial tabular-num">
                              {row.initialValue}
                            </td>
                            <td className="pnl-comparison-final tabular-num">
                              {row.finalValue}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          ) : visibleItems.length === 0 ? (
            <p className="pnl-timeline-empty">
              {filter === "notes"
                ? "Aún no hay notas internas en esta cotización."
                : "Aún no hay eventos registrados para este filtro."}
            </p>
          ) : (
            <ol
              className="pnl-timeline-list"
              aria-label="Historial cronológico de notas y cambios"
            >
              {visibleItems.map((item) => {
                const isUnreadInVisit = isTimelineItemUnreadForUser(
                  item,
                  currentUserId,
                  seenAtSnapshot,
                );

                if (item.kind === "note") {
                  const { entry } = item;
                  const isConfirming = confirmDeleteId === entry.id;
                  const isDeleting = deletingNoteId === entry.id;

                  return (
                    <li
                      key={`note-${entry.id}`}
                      className={`pnl-timeline-item is-note${
                        isUnreadInVisit ? " is-unread" : ""
                      }`}
                      data-timeline-kind="note"
                      data-timeline-unread={isUnreadInVisit ? "true" : "false"}
                    >
                      <div className="pnl-timeline-item-head">
                        <div className="pnl-timeline-author">
                          <span className="pnl-timeline-icon is-note">
                            <StickyNote size={14} aria-hidden="true" />
                          </span>
                          <span className="pnl-timeline-actor-name">
                            {entry.authorName}
                          </span>
                          <span
                            className={`pnl-timeline-role-tag ${
                              entry.authorRole === "Super Admin"
                                ? "is-super"
                                : entry.authorRole === "Admin"
                                  ? "is-admin"
                                  : "is-system"
                            }`}
                          >
                            {entry.authorRole}
                          </span>
                          {isUnreadInVisit && (
                            <span className="pnl-timeline-unread-pill">
                              Nuevo
                            </span>
                          )}
                        </div>

                        <div className="pnl-timeline-meta-right">
                          <time className="pnl-timeline-time tabular-num">
                            {formatDateTime(entry.createdAt)}
                          </time>
                          {canDeleteNotes && !isConfirming && (
                            <button
                              type="button"
                              className="pnl-timeline-delete-btn"
                              aria-label={`Eliminar nota de ${entry.authorName}`}
                              disabled={Boolean(deletingNoteId)}
                              onClick={() => setConfirmDeleteId(entry.id)}
                            >
                              <Trash2 size={14} aria-hidden="true" />
                            </button>
                          )}
                        </div>
                      </div>

                      <p className="pnl-timeline-note-text">{entry.text}</p>

                      {canDeleteNotes && isConfirming && (
                        <div
                          className="pnl-timeline-confirm-bar"
                          role="group"
                          aria-label="Confirmar eliminación de nota"
                        >
                          <span>
                            ¿Eliminar esta nota? Quedará registro en el log.
                          </span>
                          <div className="pnl-timeline-confirm-actions">
                            <button
                              type="button"
                              className="pnl-timeline-confirm-cancel"
                              disabled={isDeleting}
                              onClick={() => setConfirmDeleteId(null)}
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              className="pnl-timeline-confirm-delete"
                              disabled={isDeleting}
                              onClick={() => void handleConfirmDelete(entry.id)}
                            >
                              {isDeleting ? "Eliminando..." : "Confirmar"}
                            </button>
                          </div>
                        </div>
                      )}
                    </li>
                  );
                }

                const { entry } = item;
                return (
                  <li
                    key={`act-${entry.id}`}
                    className={`pnl-timeline-item is-activity is-${entry.type}${
                      isUnreadInVisit ? " is-unread" : ""
                    }`}
                    data-timeline-kind="activity"
                    data-activity-type={entry.type}
                    data-timeline-unread={isUnreadInVisit ? "true" : "false"}
                  >
                    <div className="pnl-timeline-item-head">
                      <div className="pnl-timeline-author">
                        <span className={`pnl-timeline-icon is-${entry.type}`}>
                          {renderActivityIcon(entry.type)}
                        </span>
                        <span className="pnl-timeline-actor-name">
                          {entry.actorName}
                        </span>
                        <span
                          className={`pnl-timeline-role-tag ${
                            entry.actorRole === "Super Admin"
                              ? "is-super"
                              : entry.actorRole === "Admin"
                                ? "is-admin"
                                : "is-system"
                          }`}
                        >
                          {entry.actorRole}
                        </span>
                        {isUnreadInVisit && (
                          <span className="pnl-timeline-unread-pill">
                            Nuevo
                          </span>
                        )}
                      </div>
                      <time className="pnl-timeline-time tabular-num">
                        {formatDateTime(entry.createdAt)}
                      </time>
                    </div>

                    <p className="pnl-timeline-activity-summary">
                      {entry.summary}
                      {entry.detail ? (
                        <span className="pnl-timeline-activity-detail">
                          {" "}
                          · {entry.detail}
                        </span>
                      ) : null}
                    </p>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
