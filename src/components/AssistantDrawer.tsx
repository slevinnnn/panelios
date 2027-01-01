"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowRight,
  CheckCircle2,
  MessageCircle,
  PhoneCall,
  RotateCcw,
  Send,
  Sparkles,
  X,
} from "lucide-react";
import {
  ASSISTANT_MAX_HISTORY_MESSAGES,
  ASSISTANT_MAX_MESSAGE_CHARS,
  ASSISTANT_NAME,
  getContextualSuggestions,
  type AssistantActionLink,
  type AssistantChatMessage,
  type AssistantLiveContext,
} from "@/lib/assistant-logic";

const STORAGE_KEY = "panelios_assistant_history_v1";

interface UiMessage extends AssistantChatMessage {
  readonly id: string;
  readonly actions?: readonly AssistantActionLink[];
  readonly offerContactCapture?: boolean;
}

export interface AssistantDrawerProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly liveContext?: AssistantLiveContext | null;
}

function readStoredMessages(): UiMessage[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m): m is UiMessage =>
          Boolean(m) &&
          typeof m === "object" &&
          ((m as UiMessage).role === "user" ||
            (m as UiMessage).role === "assistant") &&
          typeof (m as UiMessage).content === "string",
      )
      .slice(-ASSISTANT_MAX_HISTORY_MESSAGES);
  } catch {
    return [];
  }
}

export function AssistantDrawer({
  open,
  onClose,
  liveContext = null,
}: AssistantDrawerProps) {
  const pathname = usePathname() ?? "/";
  const baseId = useId();
  const [messages, setMessages] = useState<UiMessage[]>([]);
  const [draft, setDraft] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [hydrated, setHydrated] = useState(false);
  const [contactName, setContactName] = useState("");
  const [contactValue, setContactValue] = useState("");
  const [contactHoneypot, setContactHoneypot] = useState("");
  const [contactSubmitting, setContactSubmitting] = useState(false);
  const [contactError, setContactError] = useState<string | null>(null);
  const [contactSuccess, setContactSuccess] = useState<string | null>(null);

  const inputRef = useRef<HTMLInputElement | null>(null);
  const listRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setMessages(readStoredMessages());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(messages.slice(-ASSISTANT_MAX_HISTORY_MESSAGES)),
      );
    } catch {
      // sessionStorage bloqueado en modo privado
    }
  }, [messages, hydrated]);

  useEffect(() => {
    if (!open) return;
    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 90);

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [open, onClose]);

  useEffect(() => {
    if (!open || !listRef.current) return;
    listRef.current.scrollTop = listRef.current.scrollHeight;
  }, [messages, isSending, open]);

  if (!open) return null;

  const suggestions = getContextualSuggestions(pathname);

  const sendMessage = async (rawText: string) => {
    const text = rawText.trim();
    if (!text || isSending) return;
    if (text.length > ASSISTANT_MAX_MESSAGE_CHARS) {
      setErrorMsg(
        `Tu mensaje supera el máximo de ${ASSISTANT_MAX_MESSAGE_CHARS} caracteres.`,
      );
      return;
    }

    setErrorMsg(null);
    const userMsg: UiMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: text,
    };

    const historyPayload: AssistantChatMessage[] = messages
      .slice(-ASSISTANT_MAX_HISTORY_MESSAGES)
      .map((m) => ({ role: m.role, content: m.content }));

    setMessages((prev) =>
      [...prev, userMsg].slice(-ASSISTANT_MAX_HISTORY_MESSAGES),
    );
    setDraft("");
    setIsSending(true);

    try {
      const response = await fetch("/api/asistente", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          history: historyPayload,
          routeOrigin: pathname,
          ...(liveContext ? { liveContext } : {}),
        }),
      });

      const data = (await response.json()) as {
        ok?: boolean;
        reply?: string;
        error?: string;
        actions?: AssistantActionLink[];
        offerContactCapture?: boolean;
      };

      if (!response.ok || !data.reply) {
        const fallbackText =
          data.error ||
          "No pudimos procesar tu consulta en este momento. Intenta nuevamente o escríbenos por WhatsApp.";
        setMessages((prev) =>
          [
            ...prev,
            {
              id: `a-${Date.now()}`,
              role: "assistant" as const,
              content: fallbackText,
              actions: data.actions,
            },
          ].slice(-ASSISTANT_MAX_HISTORY_MESSAGES),
        );
      } else {
        setMessages((prev) =>
          [
            ...prev,
            {
              id: `a-${Date.now()}`,
              role: "assistant" as const,
              content: data.reply!,
              actions: Array.isArray(data.actions) ? data.actions : undefined,
              offerContactCapture: Boolean(data.offerContactCapture),
            },
          ].slice(-ASSISTANT_MAX_HISTORY_MESSAGES),
        );
      }
    } catch {
      setErrorMsg(
        "Hubo un problema de conexión. Revisa tu internet e intenta nuevamente.",
      );
    } finally {
      setIsSending(false);
    }
  };

  const handleContactSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (contactSubmitting) return;
    setContactError(null);
    setContactSubmitting(true);

    const lastUserMessage = [...messages]
      .reverse()
      .find((m) => m.role === "user")?.content;

    try {
      const response = await fetch("/api/asistente/contacto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: contactName.trim(),
          contact: contactValue.trim(),
          website: contactHoneypot,
          routeOrigin: pathname,
          conversationSnippet: lastUserMessage ?? "",
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };
      if (!response.ok || !data.ok) {
        setContactError(
          data.error ||
            "No pudimos enviar tus datos. Intenta nuevamente o escríbenos por WhatsApp.",
        );
      } else {
        setContactSuccess(
          data.message ||
            "¡Listo! Recibimos tus datos y te contactaremos pronto.",
        );
        setContactName("");
        setContactValue("");
      }
    } catch {
      setContactError("Problema de conexión. Intenta nuevamente o usa WhatsApp.");
    } finally {
      setContactSubmitting(false);
    }
  };

  const handleReset = () => {
    setMessages([]);
    setErrorMsg(null);
    setDraft("");
    setContactName("");
    setContactValue("");
    setContactError(null);
    setContactSuccess(null);
    if (typeof window !== "undefined") {
      try {
        window.sessionStorage.removeItem(STORAGE_KEY);
      } catch {
        // noop
      }
    }
    inputRef.current?.focus();
  };

  return (
    <div
      className="sw-assistant-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) {
          onClose();
        }
      }}
    >
      <section
        className="sw-assistant-drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby={`${baseId}-title`}
        data-testid="assistant-drawer"
      >
        <header className="sw-assistant-header">
          <div className="sw-assistant-header-id">
            <span className="sw-assistant-avatar" aria-hidden="true">
              <Sparkles size={16} strokeWidth={2.2} />
            </span>
            <div>
              <h2 id={`${baseId}-title`} className="sw-assistant-title">
                {ASSISTANT_NAME}
              </h2>
              <p className="sw-assistant-subtitle">
                <span className="sw-assistant-online-dot" aria-hidden="true" />
                Asistente virtual · Energía solar Chile
              </p>
            </div>
          </div>

          <div className="sw-assistant-header-actions">
            {messages.length > 0 ? (
              <button
                type="button"
                className="sw-assistant-icon-btn"
                onClick={handleReset}
                aria-label="Reiniciar conversación"
                title="Reiniciar conversación"
              >
                <RotateCcw size={16} aria-hidden="true" />
              </button>
            ) : null}
            <button
              type="button"
              className="sw-assistant-icon-btn"
              onClick={onClose}
              aria-label="Cerrar Asesor Panelios"
              data-testid="assistant-close-btn"
            >
              <X size={18} aria-hidden="true" />
            </button>
          </div>
        </header>

        <div
          ref={listRef}
          className="sw-assistant-messages"
          aria-live="polite"
        >
          {messages.length === 0 ? (
            <div className="sw-assistant-welcome">
              <p className="sw-assistant-welcome-copy">
                Hola, soy <strong>{ASSISTANT_NAME}</strong>. Puedo ayudarte a
                elegir entre On-Grid, Híbrido u Off-Grid, calcular un valor
                estimado según tu cuenta de luz o resolver dudas de
                financiamiento y garantías.
              </p>
              <div
                className="sw-assistant-suggestions"
                role="group"
                aria-label="Preguntas sugeridas"
              >
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    className="sw-assistant-chip"
                    onClick={() => void sendMessage(suggestion)}
                    disabled={isSending}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((msg) => (
              <div
                key={msg.id}
                className={`sw-assistant-msg sw-assistant-msg--${msg.role}`}
              >
                <div className="sw-assistant-bubble">{msg.content}</div>
                {msg.role === "assistant" &&
                msg.actions &&
                msg.actions.length > 0 ? (
                  <div className="sw-assistant-actions">
                    {msg.actions.map((action) => {
                      if (action.closeOnClick) {
                        return (
                          <button
                            key={action.id}
                            type="button"
                            className={`sw-assistant-action-btn sw-assistant-action-btn--${action.variant}`}
                            onClick={onClose}
                          >
                            <span>{action.label}</span>
                            <ArrowRight size={14} aria-hidden="true" />
                          </button>
                        );
                      }
                      if (action.external) {
                        return (
                          <a
                            key={action.id}
                            href={action.href}
                            target="_blank"
                            rel="noopener noreferrer"
                            className={`sw-assistant-action-btn sw-assistant-action-btn--${action.variant}`}
                          >
                            <MessageCircle size={14} aria-hidden="true" />
                            <span>{action.label}</span>
                          </a>
                        );
                      }
                      return (
                        <Link
                          key={action.id}
                          href={action.href}
                          className={`sw-assistant-action-btn sw-assistant-action-btn--${action.variant}`}
                          onClick={onClose}
                        >
                          <span>{action.label}</span>
                          <ArrowRight size={14} aria-hidden="true" />
                        </Link>
                      );
                    })}
                  </div>
                ) : null}
                {msg.role === "assistant" && msg.offerContactCapture ? (
                  <div
                    className="sw-assistant-contact-card"
                    data-testid="assistant-contact-card"
                  >
                    {contactSuccess ? (
                      <div className="sw-assistant-contact-success">
                        <CheckCircle2 size={16} aria-hidden="true" />
                        <span>{contactSuccess}</span>
                      </div>
                    ) : (
                      <form
                        className="sw-assistant-contact-form"
                        onSubmit={(event) => void handleContactSubmit(event)}
                      >
                        <p className="sw-assistant-contact-heading">
                          <PhoneCall size={14} aria-hidden="true" />
                          <span>¿Prefieres que un asesor te contacte?</span>
                        </p>
                        <input
                          type="text"
                          tabIndex={-1}
                          autoComplete="off"
                          aria-hidden="true"
                          className="sw-assistant-contact-hp"
                          value={contactHoneypot}
                          onChange={(e) => setContactHoneypot(e.target.value)}
                        />
                        <input
                          type="text"
                          className="sw-assistant-contact-input"
                          placeholder="Tu nombre"
                          maxLength={80}
                          required
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          disabled={contactSubmitting}
                        />
                        <input
                          type="text"
                          className="sw-assistant-contact-input"
                          placeholder="Teléfono (+56 9 ...) o correo"
                          maxLength={120}
                          required
                          value={contactValue}
                          onChange={(e) => setContactValue(e.target.value)}
                          disabled={contactSubmitting}
                        />
                        {contactError ? (
                          <p className="sw-assistant-contact-error" role="alert">
                            {contactError}
                          </p>
                        ) : null}
                        <button
                          type="submit"
                          className="sw-assistant-contact-submit"
                          disabled={
                            contactSubmitting ||
                            contactName.trim().length < 2 ||
                            contactValue.trim().length < 6
                          }
                        >
                          {contactSubmitting
                            ? "Enviando..."
                            : "Enviar mis datos"}
                        </button>
                      </form>
                    )}
                  </div>
                ) : null}
              </div>
            ))
          )}

          {isSending ? (
            <div className="sw-assistant-msg sw-assistant-msg--assistant">
              <div
                className="sw-assistant-bubble sw-assistant-typing"
                aria-label="Asesor Panelios está escribiendo"
              >
                <span />
                <span />
                <span />
              </div>
            </div>
          ) : null}
        </div>

        {errorMsg ? (
          <p className="sw-assistant-error" role="alert">
            {errorMsg}
          </p>
        ) : null}

        <form
          className="sw-assistant-composer"
          onSubmit={(event) => {
            event.preventDefault();
            void sendMessage(draft);
          }}
        >
          <input
            ref={inputRef}
            type="text"
            className="sw-assistant-input"
            placeholder="Ej. Pago $120.000 de luz, ¿qué sistema conviene?"
            maxLength={ASSISTANT_MAX_MESSAGE_CHARS}
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            disabled={isSending}
            aria-label="Escribe tu pregunta para Asesor Panelios"
            data-testid="assistant-input"
          />
          <button
            type="submit"
            className="sw-assistant-send-btn"
            disabled={isSending || draft.trim().length === 0}
            aria-label="Enviar consulta"
            data-testid="assistant-send-btn"
          >
            <Send size={16} aria-hidden="true" />
          </button>
        </form>
        <p className="sw-assistant-footnote">
          Asistente virtual referencial de Panelios. Los montos definitivos se
          confirman en visita técnica.
        </p>
      </section>
    </div>
  );
}
