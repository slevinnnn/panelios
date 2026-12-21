"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight, Clock, Mail, MessageCircle, Plus, ShieldCheck } from "lucide-react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { FOOTER_CONTACT } from "@/lib/footer-data";
import {
  POSTVENTA_FAQS,
  POSTVENTA_HERO,
  POSTVENTA_INCLUDED_SERVICES,
  POSTVENTA_REASONS,
  POSTVENTA_TECHNICAL_VISIT_CALLOUT,
} from "@/lib/postventa-data";
import {
  EDITORIAL_ROUTE_DELAYS_MS,
  SECTION_CASCADE_DELAYS_MS,
} from "@/lib/reveal-logic";
import "./postventa.css";

interface FormFeedback {
  readonly tone: "error" | "info";
  readonly message: string;
}

export function PostventaPageClient() {
  const baseId = useId();
  const router = useRouter();
  const prefersReducedMotion = useReducedMotion();

  const [saleCodeInput, setSaleCodeInput] = useState("");
  const [verificationInput, setVerificationInput] = useState("");
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [loginFeedback, setLoginFeedback] = useState<FormFeedback | null>(null);

  // Modo recuperación de N° de venta por correo
  const [showRecovery, setShowRecovery] = useState(false);
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [isRecovering, setIsRecovering] = useState(false);
  const [recoveryFeedback, setRecoveryFeedback] = useState<FormFeedback | null>(
    null,
  );

  // Sección "Qué incluye la mantención" (foto izq + 3 tarjetas desplegables)
  const [activeIncludedIndex, setActiveIncludedIndex] = useState(0);
  const [openFaqId, setOpenFaqId] = useState<string | null>(
    POSTVENTA_FAQS[0].id,
  );

  const handlePortalLogin = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanedCode = saleCodeInput.trim();
    const cleanedVerification = verificationInput.trim();

    if (!cleanedCode || !cleanedVerification) {
      setLoginFeedback({
        tone: "error",
        message:
          "Ingresa tu número de venta y tu correo o los últimos 4 dígitos de tu teléfono.",
      });
      return;
    }

    setIsLoggingIn(true);
    setLoginFeedback(null);

    try {
      const response = await fetch("/api/postventa/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: cleanedCode,
          verification: cleanedVerification,
        }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        code?: string;
        error?: string;
        redirectTo?: string;
      };

      if (!response.ok || !data.ok) {
        setLoginFeedback({
          tone: data.code === "NOT_CLOSED" ? "info" : "error",
          message:
            data.error ??
            "No pudimos validar tus datos. Revisa el código e intenta nuevamente.",
        });
        return;
      }

      router.push(data.redirectTo || "/postventa/mi-sistema");
    } catch {
      setLoginFeedback({
        tone: "error",
        message: "Error de conexión al validar tu acceso. Intenta nuevamente.",
      });
    } finally {
      setIsLoggingIn(false);
    }
  };

  const handleRecoverSaleId = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const cleanedEmail = recoveryEmail.trim();
    if (!cleanedEmail || !cleanedEmail.includes("@")) {
      setRecoveryFeedback({
        tone: "error",
        message: "Ingresa un correo electrónico válido.",
      });
      return;
    }

    setIsRecovering(true);
    setRecoveryFeedback(null);

    try {
      const response = await fetch("/api/postventa/recuperar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: cleanedEmail }),
      });
      const data = (await response.json()) as {
        ok?: boolean;
        message?: string;
        error?: string;
      };

      if (!response.ok || !data.ok) {
        setRecoveryFeedback({
          tone: "error",
          message:
            data.error ?? "No pudimos procesar la solicitud en este momento.",
        });
        return;
      }

      setRecoveryFeedback({
        tone: "info",
        message: data.message ?? POSTVENTA_HERO.recoveryNeutralMessage,
      });
      setRecoveryEmail("");
    } catch {
      setRecoveryFeedback({
        tone: "error",
        message: "Error de conexión. Intenta nuevamente en unos segundos.",
      });
    } finally {
      setIsRecovering(false);
    }
  };

  return (
    <div className="sw-pv-page" data-postventa-page="true">
      {/* ── Sección 1: Hero split invertido (foto izquierda + tarjeta blanca derecha) ── */}
      <section
        className="sw-pv-hero"
        data-postventa-section="hero"
        aria-labelledby={`${baseId}-hero-title`}
      >
        <div className="sw-pv-hero-row">
          {/* Mitad izquierda: fotografía del especialista Panelios y cliente */}
          <div className="sw-pv-hero-media">
            <div className="sw-pv-hero-img-wrap">
              <img
                src={POSTVENTA_HERO.imageSrc}
                alt={POSTVENTA_HERO.imageAlt}
                className="sw-pv-hero-img"
                loading="eager"
                decoding="async"
              />
            </div>
            <div className="sw-pv-hero-media-scrim" aria-hidden="true" />
            <div className="sw-pv-hero-pill">
              <span className="sw-pv-hero-pill-dot" aria-hidden="true" />
              <span>{POSTVENTA_HERO.imageBadge}</span>
            </div>
          </div>

          {/* Mitad derecha: panel blanco con tarjeta para acceder al historial */}
          <div className="sw-pv-hero-card">
            <nav
              className="sw-pv-breadcrumb"
              aria-label="Ruta de navegación"
            >
              <Link href="/">{POSTVENTA_HERO.breadcrumbHome}</Link>
              <span aria-hidden="true">/</span>
              <span className="sw-pv-breadcrumb-current">
                {POSTVENTA_HERO.breadcrumbCurrent}
              </span>
            </nav>

            <div className="sw-pv-hero-head">
              <RevealText
                as="h1"
                id={`${baseId}-hero-title`}
                className="sw-pv-hero-title"
                immediate
                baseDelayMs={EDITORIAL_ROUTE_DELAYS_MS.heading}
                text={POSTVENTA_HERO.headline}
              />
              <ScrollReveal
                as="p"
                className="sw-pv-hero-subtitle"
                variant="text"
                immediate
                delayMs={EDITORIAL_ROUTE_DELAYS_MS.subtitle}
              >
                {POSTVENTA_HERO.subtitle}
              </ScrollReveal>
            </div>

            <ScrollReveal
              as="div"
              className="sw-pv-access-box"
              variant="card"
              immediate
              delayMs={EDITORIAL_ROUTE_DELAYS_MS.cards}
            >
              {!showRecovery ? (
                <>
                  <form
                    className="sw-pv-access-form"
                    onSubmit={handlePortalLogin}
                  >
                    <div className="sw-pv-field-light">
                      <label
                        htmlFor={`${baseId}-sale-code`}
                        className="sw-pv-label"
                      >
                        Número de venta
                      </label>
                      <input
                        id={`${baseId}-sale-code`}
                        type="text"
                        className="sw-pv-input"
                        placeholder={POSTVENTA_HERO.codePlaceholder}
                        value={saleCodeInput}
                        onChange={(e) => setSaleCodeInput(e.target.value)}
                        autoComplete="off"
                        spellCheck={false}
                      />
                    </div>

                    <div className="sw-pv-field-light">
                      <label
                        htmlFor={`${baseId}-verification`}
                        className="sw-pv-label"
                      >
                        Verificación rápida (correo o últimos 4 dígitos de tu
                        teléfono)
                      </label>
                      <input
                        id={`${baseId}-verification`}
                        type="text"
                        className="sw-pv-input"
                        placeholder={POSTVENTA_HERO.verificationPlaceholder}
                        value={verificationInput}
                        onChange={(e) => setVerificationInput(e.target.value)}
                        autoComplete="off"
                      />
                    </div>

                    {loginFeedback ? (
                      <div
                        role="alert"
                        className={`sw-pv-feedback sw-pv-feedback--${loginFeedback.tone}`}
                        data-testid="postventa-login-feedback"
                      >
                        {loginFeedback.message}
                      </div>
                    ) : null}

                    <button
                      type="submit"
                      className="sw-pv-btn-primary"
                      disabled={isLoggingIn}
                    >
                      <span>
                        {isLoggingIn
                          ? "Verificando acceso..."
                          : POSTVENTA_HERO.submitLabel}
                      </span>
                      <ArrowRight size={16} aria-hidden="true" />
                    </button>
                  </form>

                  <button
                    type="button"
                    className="sw-pv-link-btn"
                    onClick={() => {
                      setShowRecovery(true);
                      setLoginFeedback(null);
                      setRecoveryFeedback(null);
                    }}
                  >
                    {POSTVENTA_HERO.forgotButtonLabel}
                  </button>
                </>
              ) : (
                <>
                  <form
                    className="sw-pv-access-form"
                    onSubmit={handleRecoverSaleId}
                  >
                    <p className="sw-pv-recovery-note">
                      Ingresa el correo electrónico con el que realizaste tu
                      cotización inicial y te reenviaremos tu número de venta.
                    </p>

                    <div className="sw-pv-field-light">
                      <label
                        htmlFor={`${baseId}-recovery-email`}
                        className="sw-pv-label"
                      >
                        Correo de tu cotización inicial
                      </label>
                      <input
                        id={`${baseId}-recovery-email`}
                        type="email"
                        className="sw-pv-input"
                        placeholder="nombre@correo.com"
                        value={recoveryEmail}
                        onChange={(e) => setRecoveryEmail(e.target.value)}
                        required
                      />
                    </div>

                    {recoveryFeedback ? (
                      <div
                        role="status"
                        className={`sw-pv-feedback sw-pv-feedback--${recoveryFeedback.tone}`}
                        data-testid="postventa-recovery-feedback"
                      >
                        {recoveryFeedback.message}
                      </div>
                    ) : null}

                    <button
                      type="submit"
                      className="sw-pv-btn-primary"
                      disabled={isRecovering}
                    >
                      <Mail size={16} aria-hidden="true" />
                      <span>
                        {isRecovering
                          ? "Enviando solicitud..."
                          : "Reenviar mi número de venta"}
                      </span>
                    </button>
                  </form>

                  <button
                    type="button"
                    className="sw-pv-link-btn"
                    onClick={() => {
                      setShowRecovery(false);
                      setRecoveryFeedback(null);
                    }}
                  >
                    ← Volver a ingresar con mi número de venta
                  </button>
                </>
              )}
            </ScrollReveal>
          </div>
        </div>
      </section>

      {/* ── Sección 2: Qué incluye la mantención (ENCIMA de Cuidado preventivo, 0 precios) ── */}
      <section
        id="que-incluye-mantencion"
        className="sw-pv-included-section"
        data-postventa-section="included"
        aria-labelledby={`${baseId}-included-title`}
      >
        <div className="sw-pv-container">
          <div className="sw-pv-topbar">
            <p className="sw-pv-side-label">Mantención técnica</p>
          </div>

          <div className="sw-pv-section-header">
            <div>
              <RevealText
                as="h2"
                id={`${baseId}-included-title`}
                className="sw-pv-section-title"
                baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
                text="Qué incluye nuestra mantención técnica"
              />
              <ScrollReveal
                as="p"
                className="sw-pv-section-lead"
                variant="text"
                delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
              >
                Tres etapas ejecutadas en terreno por técnicos certificados para
                cuidar tu planta solar de principio a fin.
              </ScrollReveal>
            </div>

            <span className="sw-pv-duration-pill">
              <Clock size={16} aria-hidden="true" />
              <span>Duración estimada: 3 a 4 horas</span>
            </span>
          </div>

          <ScrollReveal variant="card" delayMs={SECTION_CASCADE_DELAYS_MS.cards}>
            <div className="sw-pv-split-interactive">
              <div
                className="sw-pv-split-media"
                data-active-service={
                  POSTVENTA_INCLUDED_SERVICES[activeIncludedIndex].id
                }
              >
                {POSTVENTA_INCLUDED_SERVICES.map((service, index) => {
                  const isActive = index === activeIncludedIndex;
                  return (
                    <motion.div
                      key={service.id}
                      className="sw-pv-split-photo-layer"
                      aria-hidden={!isActive}
                      initial={false}
                      animate={{
                        opacity: isActive ? 1 : 0,
                        scale: prefersReducedMotion ? 1 : isActive ? 1 : 1.03,
                      }}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0 }
                          : { duration: 0.6, ease: [0.22, 1, 0.36, 1] }
                      }
                      style={{ zIndex: isActive ? 2 : 1 }}
                    >
                      <img
                        src={service.imageSrc}
                        alt={isActive ? service.imageAlt : ""}
                        className="sw-pv-split-photo"
                        loading={index === 0 ? "eager" : "lazy"}
                      />
                    </motion.div>
                  );
                })}
              </div>

              <div
                className="sw-pv-split-list"
                role="tablist"
                aria-label="Servicios incluidos en la mantención técnica"
              >
                {POSTVENTA_INCLUDED_SERVICES.map((service, index) => {
                  const isSelected = index === activeIncludedIndex;
                  const buttonId = `${baseId}-inc-btn-${service.id}`;
                  const panelId = `${baseId}-inc-panel-${service.id}`;

                  return (
                    <div
                      key={service.id}
                      className={`sw-pv-split-item${isSelected ? " is-active" : ""}`}
                    >
                      <h3 className="sw-pv-split-heading">
                        <button
                          id={buttonId}
                          type="button"
                          role="tab"
                          aria-selected={isSelected}
                          aria-expanded={isSelected}
                          aria-controls={panelId}
                          className="sw-pv-split-trigger"
                          onClick={() => setActiveIncludedIndex(index)}
                        >
                          <span>{service.title}</span>
                          <span
                            className="sw-pv-split-plus"
                            aria-hidden="true"
                          >
                            <Plus size={16} strokeWidth={2} />
                          </span>
                        </button>
                      </h3>

                      <div
                        id={panelId}
                        role="tabpanel"
                        aria-labelledby={buttonId}
                        aria-hidden={!isSelected}
                      >
                        <AnimatePresence initial={false}>
                          {isSelected ? (
                            <motion.div
                              key={`inc-desc-${service.id}`}
                              style={{ overflow: "hidden" }}
                              initial={
                                prefersReducedMotion
                                  ? { opacity: 1, height: "auto" }
                                  : { opacity: 0, height: 0, y: 12 }
                              }
                              animate={{ opacity: 1, height: "auto", y: 0 }}
                              exit={{ opacity: 0, height: 0, y: 8 }}
                              transition={
                                prefersReducedMotion
                                  ? { duration: 0 }
                                  : {
                                      height: {
                                        duration: 0.36,
                                        ease: [0.22, 1, 0.36, 1],
                                      },
                                      opacity: {
                                        duration: 0.28,
                                        ease: [0.22, 1, 0.36, 1],
                                      },
                                      y: {
                                        duration: 0.34,
                                        ease: [0.22, 1, 0.36, 1],
                                      },
                                    }
                              }
                            >
                              <p className="sw-pv-split-desc">
                                {service.description}
                              </p>
                            </motion.div>
                          ) : null}
                        </AnimatePresence>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ── Sección 3: Visita técnica y contacto directo ante cualquier problema ─ */}
      <section
        id="visita-tecnica"
        className="sw-pv-support-section"
        data-postventa-section="support"
        aria-labelledby={`${baseId}-support-title`}
      >
        <div className="sw-pv-container">
          <ScrollReveal
            as="div"
            className="sw-pv-support-card"
            variant="card"
            delayMs={SECTION_CASCADE_DELAYS_MS.cards}
          >
            <div>
              <span className="sw-pv-support-kicker">
                {POSTVENTA_TECHNICAL_VISIT_CALLOUT.sideLabel}
              </span>
              <h2 id={`${baseId}-support-title`} className="sw-pv-support-title">
                {POSTVENTA_TECHNICAL_VISIT_CALLOUT.headline}
              </h2>
              <p className="sw-pv-support-body">
                {POSTVENTA_TECHNICAL_VISIT_CALLOUT.body}
              </p>
            </div>

            <div className="sw-pv-support-aside">
              <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <ShieldCheck size={18} color="#85ced1" aria-hidden="true" />
                <p className="sw-pv-support-price">
                  {POSTVENTA_TECHNICAL_VISIT_CALLOUT.priceBadge}
                </p>
              </div>
              <p className="sw-pv-support-price-note">
                {POSTVENTA_TECHNICAL_VISIT_CALLOUT.priceNote}
              </p>
              <div className="sw-pv-support-actions">
                <a
                  href={FOOTER_CONTACT.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="sw-pv-btn-primary"
                >
                  <MessageCircle size={16} aria-hidden="true" />
                  <span>Contactar por WhatsApp</span>
                </a>
                <a
                  href={FOOTER_CONTACT.emailHref}
                  className="sw-pv-btn-ghost"
                >
                  <Mail size={16} aria-hidden="true" />
                  <span>Escribir por correo</span>
                </a>
              </div>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* ── Sección 4: Cuidado preventivo — 3 razones (DEBAJO de Qué incluye) ── */}
      <section
        id="razones-mantencion"
        className="sw-pv-reasons-section"
        data-postventa-section="reasons"
        aria-labelledby={`${baseId}-reasons-title`}
      >
        <div className="sw-pv-container">
          <div className="sw-pv-topbar">
            <p className="sw-pv-side-label">Cuidado preventivo</p>
          </div>

          <div className="sw-pv-section-header">
            <div>
              <RevealText
                as="h2"
                id={`${baseId}-reasons-title`}
                className="sw-pv-section-title"
                baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
                text="3 razones para mantener tu sistema solar"
              />
              <ScrollReveal
                as="p"
                className="sw-pv-section-lead"
                variant="text"
                delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
              >
                Tu planta solar está construida para acompañarte por décadas; el
                cuidado preventivo conserva su rendimiento y respaldo intactos.
              </ScrollReveal>
            </div>
          </div>

          <div className="sw-pv-reasons-grid">
            {POSTVENTA_REASONS.map((reason, index) => (
              <ScrollReveal
                key={reason.id}
                as="article"
                className="sw-pv-reason-card"
                variant="card"
                delayMs={SECTION_CASCADE_DELAYS_MS.cards}
                staggerIndex={index}
              >
                <span className="sw-pv-reason-num">0{index + 1}</span>
                <h3>{reason.title}</h3>
                <p>{reason.description}</p>
              </ScrollReveal>
            ))}
          </div>
        </div>
      </section>

      {/* ── Sección 5: Preguntas frecuentes ───────────────────────────────── */}
      <section
        id="preguntas-postventa"
        className="sw-pv-faq-section"
        data-postventa-section="faq"
        aria-labelledby={`${baseId}-faq-title`}
      >
        <div className="sw-pv-container">
          <div className="sw-pv-faq-layout">
            <div>
              <RevealText
                as="h2"
                id={`${baseId}-faq-title`}
                className="sw-pv-section-title"
                baseDelayMs={SECTION_CASCADE_DELAYS_MS.headingSolo}
                text="Preguntas frecuentes de postventa"
              />
              <ScrollReveal
                as="p"
                className="sw-pv-section-lead"
                variant="text"
                delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
              >
                Respuestas claras sobre tiempos de visita, revisión técnica,
                seguridad de acceso y recuperación de tu número de venta.
              </ScrollReveal>
            </div>

            <ScrollReveal
              as="div"
              className="sw-pv-faq-list"
              variant="card"
              delayMs={SECTION_CASCADE_DELAYS_MS.cards}
            >
              {POSTVENTA_FAQS.map((item) => {
                const isOpen = openFaqId === item.id;
                const buttonId = `${baseId}-faq-btn-${item.id}`;
                const panelId = `${baseId}-faq-panel-${item.id}`;

                return (
                  <div
                    key={item.id}
                    className={`sw-pv-faq-item${isOpen ? " is-open" : ""}`}
                  >
                    <h3 className="sw-pv-faq-heading">
                      <button
                        id={buttonId}
                        type="button"
                        className="sw-pv-faq-trigger"
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() =>
                          setOpenFaqId((current) =>
                            current === item.id ? null : item.id,
                          )
                        }
                      >
                        <span>{item.question}</span>
                        <span className="sw-pv-faq-plus" aria-hidden="true">
                          <Plus size={16} strokeWidth={2} />
                        </span>
                      </button>
                    </h3>

                    <div
                      id={panelId}
                      role="region"
                      aria-labelledby={buttonId}
                      aria-hidden={!isOpen}
                    >
                      <AnimatePresence initial={false}>
                        {isOpen ? (
                          <motion.div
                            key={`pv-faq-${item.id}`}
                            style={{ overflow: "hidden" }}
                            initial={
                              prefersReducedMotion
                                ? { opacity: 1, height: "auto" }
                                : { opacity: 0, height: 0 }
                            }
                            animate={{ opacity: 1, height: "auto" }}
                            exit={{ opacity: 0, height: 0 }}
                            transition={
                              prefersReducedMotion
                                ? { duration: 0 }
                                : {
                                    height: {
                                      duration: 0.34,
                                      ease: [0.22, 1, 0.36, 1],
                                    },
                                    opacity: {
                                      duration: 0.24,
                                      ease: [0.22, 1, 0.36, 1],
                                    },
                                  }
                            }
                          >
                            <p className="sw-pv-faq-answer">{item.answer}</p>
                          </motion.div>
                        ) : null}
                      </AnimatePresence>
                    </div>
                  </div>
                );
              })}
            </ScrollReveal>
          </div>
        </div>
      </section>
    </div>
  );
}
