"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertCircle, ArrowLeft, Eye, EyeOff } from "lucide-react";
import ParticleRays from "@/components/ParticleRays";
import { PaneliosLogo } from "@/components/PaneliosLogo";
import { validateLoginCredentialsInput } from "@/lib/admin-auth-logic";
import "./admin-login.css";

interface LoginResponsePayload {
  ok?: boolean;
  error?: string;
  errors?: Record<string, string>;
}

export function AdminLoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSubmitting) return;

    const validation = validateLoginCredentialsInput({ email, password });
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setFormError(validation.message);
      return;
    }

    setFieldErrors({});
    setFormError(null);
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          email: validation.email,
          password: validation.password,
        }),
      });

      let payload: LoginResponsePayload | null = null;
      try {
        payload = (await response.json()) as LoginResponsePayload;
      } catch {
        payload = null;
      }

      if (!response.ok || !payload?.ok) {
        if (payload?.errors) {
          setFieldErrors(payload.errors);
        }
        setFormError(
          payload?.error ??
            "No fue posible iniciar sesión. Inténtalo nuevamente.",
        );
        setIsSubmitting(false);
        return;
      }

      router.push("/administrador");
      router.refresh();
    } catch {
      setFormError(
        "No fue posible conectar con el servidor. Verifica tu conexión e inténtalo nuevamente.",
      );
      setIsSubmitting(false);
    }
  }

  return (
    <main className="pnl-login-shell" data-admin-login="true">
      <div className="pnl-login-bg" aria-hidden="true">
        <ParticleRays
          color="#85ced1"
          particleColor="#ffe6ad"
          intensity={1}
          spread={0.85}
          length={2}
          originX={0.08}
          angle={54}
          rayCount={9}
          particleCount={5000}
          particleSize={1.35}
          speed={0.55}
          sparkle={1}
          hoverRadius={0.16}
          rippleStrength={1}
          rippleSpeed={1}
          intro
          introDuration={1.6}
          lightMode={false}
        />
      </div>

      <section
        className="pnl-login-card"
        aria-labelledby="pnl-login-heading"
      >
        <div className="pnl-login-brand">
          <PaneliosLogo
            width={44}
            height={28}
            className="pnl-login-logo"
          />
          <span className="pnl-login-wordmark">PANELIOS</span>
        </div>

        <h1 id="pnl-login-heading" className="pnl-login-title">
          Acceso al panel
        </h1>
        <p className="pnl-login-subtitle">
          Ingresa con tu correo corporativo y contraseña para gestionar
          cotizaciones y configuración de Panelios.
        </p>

        {formError && (
          <div className="pnl-login-alert" role="alert" aria-live="assertive">
            <AlertCircle
              size={18}
              className="pnl-login-alert-icon"
              aria-hidden="true"
            />
            <span>{formError}</span>
          </div>
        )}

        <form
          className="pnl-login-form"
          onSubmit={handleSubmit}
          noValidate
        >
          <div className="pnl-login-field">
            <label htmlFor="admin-login-email" className="pnl-login-label">
              Correo electrónico
            </label>
            <input
              id="admin-login-email"
              name="email"
              type="email"
              inputMode="email"
              autoComplete="email"
              placeholder="equipo@panelios.cl"
              className="pnl-login-input"
              value={email}
              disabled={isSubmitting}
              aria-invalid={Boolean(fieldErrors.email)}
              aria-describedby={
                fieldErrors.email ? "admin-login-email-error" : undefined
              }
              onChange={(event) => {
                setEmail(event.target.value);
                if (fieldErrors.email) {
                  setFieldErrors((prev) => {
                    const next = { ...prev };
                    delete next.email;
                    return next;
                  });
                }
                if (formError) {
                  setFormError(null);
                }
              }}
            />
            {fieldErrors.email && (
              <p
                id="admin-login-email-error"
                className="pnl-login-field-error"
              >
                {fieldErrors.email}
              </p>
            )}
          </div>

          <div className="pnl-login-field">
            <label htmlFor="admin-login-password" className="pnl-login-label">
              Contraseña
            </label>
            <div className="pnl-login-password-wrap">
              <input
                id="admin-login-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Ingresa tu contraseña"
                className="pnl-login-input pnl-login-password-input"
                value={password}
                disabled={isSubmitting}
                aria-invalid={Boolean(fieldErrors.password)}
                aria-describedby={
                  fieldErrors.password
                    ? "admin-login-password-error"
                    : undefined
                }
                onChange={(event) => {
                  setPassword(event.target.value);
                  if (fieldErrors.password) {
                    setFieldErrors((prev) => {
                      const next = { ...prev };
                      delete next.password;
                      return next;
                    });
                  }
                  if (formError) {
                    setFormError(null);
                  }
                }}
              />
              <button
                type="button"
                className="pnl-login-toggle"
                aria-label={
                  showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                }
                aria-pressed={showPassword}
                disabled={isSubmitting}
                onClick={() => setShowPassword((prev) => !prev)}
              >
                {showPassword ? (
                  <EyeOff size={18} aria-hidden="true" />
                ) : (
                  <Eye size={18} aria-hidden="true" />
                )}
              </button>
            </div>
            {fieldErrors.password && (
              <p
                id="admin-login-password-error"
                className="pnl-login-field-error"
              >
                {fieldErrors.password}
              </p>
            )}
          </div>

          <button
            type="submit"
            className="pnl-login-submit"
            disabled={isSubmitting}
            aria-busy={isSubmitting}
          >
            {isSubmitting ? "Ingresando..." : "Ingresar"}
          </button>
        </form>

        <div className="pnl-login-footer">
          <Link href="/" className="pnl-login-back-link">
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Volver a Panelios</span>
          </Link>
        </div>
      </section>
    </main>
  );
}
