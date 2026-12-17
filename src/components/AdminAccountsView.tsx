"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Shield,
  Trash2,
  UserCheck,
  UserPlus,
  UserX,
  X,
} from "lucide-react";
import {
  canModifyAccountStatusOrRevoke,
  MIN_ADMIN_PASSWORD_LENGTH,
  validateNewAccountInput,
} from "@/lib/admin-auth-logic";
import type {
  AdminAccountStatus,
  AdminRole,
  PublicAdminAccount,
} from "@/lib/admin-types";

export interface AccountActionResult {
  ok: boolean;
  error?: string;
  errors?: Record<string, string>;
}

export interface CreateAdminAccountInput {
  name: string;
  email: string;
  password: string;
  role: AdminRole;
}

export interface AdminAccountsViewProps {
  currentUserId: string;
  accounts: readonly PublicAdminAccount[];
  onCreateAccount: (
    input: CreateAdminAccountInput,
  ) => Promise<AccountActionResult>;
  onUpdateAccountStatus: (
    accountId: string,
    nextStatus: AdminAccountStatus,
  ) => Promise<AccountActionResult>;
  onRevokeAccount: (accountId: string) => Promise<AccountActionResult>;
  pendingAccountIds?: ReadonlySet<string>;
}

const CREATABLE_ROLES: readonly AdminRole[] = ["Admin", "Super Admin"] as const;

function getRolePermissionsSummary(role: AdminRole): string {
  if (role === "Super Admin") {
    return "Control total: cotizaciones, cuentas, precios, tarifas, plataforma y auditoría.";
  }
  return "Operación comercial: resumen, cotizaciones, notas internas y exportación CSV.";
}

export function AdminAccountsView({
  currentUserId,
  accounts,
  onCreateAccount,
  onUpdateAccountStatus,
  onRevokeAccount,
  pendingAccountIds,
}: AdminAccountsViewProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole] = useState<AdminRole>("Admin");
  const [showPassword, setShowPassword] = useState(false);

  const [isCreating, setIsCreating] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [formStatus, setFormStatus] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  const [tableError, setTableError] = useState<string | null>(null);
  const [tableStatus, setTableStatus] = useState<string | null>(null);

  const [revokeTarget, setRevokeTarget] = useState<PublicAdminAccount | null>(
    null,
  );
  const [isRevoking, setIsRevoking] = useState(false);
  const [revokeError, setRevokeError] = useState<string | null>(null);

  const cancelRevokeButtonRef = useRef<HTMLButtonElement | null>(null);
  const previousFocusRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!revokeTarget) return;

    previousFocusRef.current =
      document.activeElement instanceof HTMLElement
        ? document.activeElement
        : null;
    cancelRevokeButtonRef.current?.focus();

    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape" && !isRevoking) {
        event.preventDefault();
        setRevokeTarget(null);
        setRevokeError(null);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      previousFocusRef.current?.focus();
    };
  }, [revokeTarget, isRevoking]);

  function clearFieldError(field: string) {
    if (fieldErrors[field]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (formError) setFormError(null);
    if (formStatus) setFormStatus(null);
  }

  async function handleCreateSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isCreating) return;

    const validation = validateNewAccountInput(
      { name, email, password, role },
      accounts.map((acc) => acc.email),
    );

    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setFormError(validation.message);
      setFormStatus(null);
      return;
    }

    setFieldErrors({});
    setFormError(null);
    setFormStatus(null);
    setIsCreating(true);

    try {
      const result = await onCreateAccount(validation.data);
      if (!result.ok) {
        if (result.errors) {
          setFieldErrors(result.errors);
        }
        setFormError(
          result.error ??
            "No fue posible crear la cuenta administradora. Inténtalo nuevamente.",
        );
        return;
      }

      const createdName = validation.data.name;
      setName("");
      setEmail("");
      setPassword("");
      setRole("Admin");
      setShowPassword(false);
      setFieldErrors({});
      setFormError(null);
      setFormStatus(`Cuenta de ${createdName} creada correctamente.`);
    } finally {
      setIsCreating(false);
    }
  }

  async function handleToggleStatus(account: PublicAdminAccount) {
    const nextStatus: AdminAccountStatus =
      account.status === "Activo" ? "Suspendido" : "Activo";
    setTableError(null);
    setTableStatus(null);

    const result = await onUpdateAccountStatus(account.id, nextStatus);
    if (!result.ok) {
      setTableError(
        result.error ??
          "No fue posible actualizar el estado de la cuenta administradora.",
      );
      return;
    }

    setTableStatus(
      nextStatus === "Suspendido"
        ? `Cuenta de ${account.name} suspendida. Sus sesiones activas fueron cerradas.`
        : `Cuenta de ${account.name} reactivada correctamente.`,
    );
  }

  async function handleConfirmRevoke() {
    if (!revokeTarget || isRevoking) return;
    setIsRevoking(true);
    setRevokeError(null);
    setTableError(null);
    setTableStatus(null);

    try {
      const result = await onRevokeAccount(revokeTarget.id);
      if (!result.ok) {
        setRevokeError(
          result.error ??
            "No fue posible revocar la cuenta administradora. Inténtalo nuevamente.",
        );
        return;
      }

      const revokedName = revokeTarget.name;
      setRevokeTarget(null);
      setRevokeError(null);
      setTableStatus(
        `Cuenta de ${revokedName} revocada definitivamente y correo liberado.`,
      );
    } finally {
      setIsRevoking(false);
    }
  }

  return (
    <div className="pnl-super-stack" data-admin-view="admins">
      {/* Formulario de creación de cuenta (RF-23) */}
      <section
        className="pnl-super-card"
        aria-labelledby="pnl-create-account-heading"
      >
        <div className="pnl-super-card-head">
          <h2 id="pnl-create-account-heading" className="pnl-super-card-title">
            Crear cuenta administradora
          </h2>
          <p className="pnl-super-card-desc">
            Crea cuentas internas con rol Admin o Super Admin. La contraseña
            inicial debe tener al menos {MIN_ADMIN_PASSWORD_LENGTH} caracteres.
          </p>
        </div>

        {formError && (
          <div
            className="pnl-admin-feedback is-error"
            role="alert"
            aria-live="assertive"
          >
            <span className="pnl-inline-feedback-text">
              <AlertCircle size={17} aria-hidden="true" />
              <span>{formError}</span>
            </span>
          </div>
        )}

        {formStatus && (
          <div
            className="pnl-admin-feedback is-info"
            role="status"
            aria-live="polite"
          >
            <span className="pnl-inline-feedback-text">
              <CheckCircle2 size={17} aria-hidden="true" />
              <span>{formStatus}</span>
            </span>
          </div>
        )}

        <form
          className="pnl-account-form"
          onSubmit={handleCreateSubmit}
          noValidate
        >
          <div className="pnl-account-form-grid">
            <div className="pnl-form-field">
              <label htmlFor="pnl-account-name" className="pnl-filter-label">
                Nombre completo
              </label>
              <input
                id="pnl-account-name"
                name="name"
                type="text"
                autoComplete="name"
                placeholder="Ej. Valentina Soto"
                className="pnl-text-input"
                value={name}
                disabled={isCreating}
                aria-invalid={Boolean(fieldErrors.name)}
                aria-describedby={
                  fieldErrors.name ? "pnl-account-name-error" : undefined
                }
                onChange={(event) => {
                  setName(event.target.value);
                  clearFieldError("name");
                }}
              />
              {fieldErrors.name && (
                <p id="pnl-account-name-error" className="pnl-field-error">
                  {fieldErrors.name}
                </p>
              )}
            </div>

            <div className="pnl-form-field">
              <label htmlFor="pnl-account-email" className="pnl-filter-label">
                Correo corporativo
              </label>
              <input
                id="pnl-account-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="off"
                placeholder="nombre@panelios.cl"
                className="pnl-text-input"
                value={email}
                disabled={isCreating}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={
                  fieldErrors.email ? "pnl-account-email-error" : undefined
                }
                onChange={(event) => {
                  setEmail(event.target.value);
                  clearFieldError("email");
                }}
              />
              {fieldErrors.email && (
                <p id="pnl-account-email-error" className="pnl-field-error">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            <div className="pnl-form-field">
              <label
                htmlFor="pnl-account-password"
                className="pnl-filter-label"
              >
                Contraseña inicial
              </label>
              <div className="pnl-password-input-wrap">
                <input
                  id="pnl-account-password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  placeholder="Mínimo 8 caracteres"
                  className="pnl-text-input pnl-password-input"
                  value={password}
                  disabled={isCreating}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={
                    fieldErrors.password
                      ? "pnl-account-password-error"
                      : "pnl-account-password-hint"
                  }
                  onChange={(event) => {
                    setPassword(event.target.value);
                    clearFieldError("password");
                  }}
                />
                <button
                  type="button"
                  className="pnl-password-toggle-btn"
                  aria-label={
                    showPassword ? "Ocultar contraseña" : "Mostrar contraseña"
                  }
                  aria-pressed={showPassword}
                  disabled={isCreating}
                  onClick={() => setShowPassword((prev) => !prev)}
                >
                  {showPassword ? (
                    <EyeOff size={18} aria-hidden="true" />
                  ) : (
                    <Eye size={18} aria-hidden="true" />
                  )}
                </button>
              </div>
              {fieldErrors.password ? (
                <p id="pnl-account-password-error" className="pnl-field-error">
                  {fieldErrors.password}
                </p>
              ) : (
                <p id="pnl-account-password-hint" className="pnl-field-hint">
                  Mínimo {MIN_ADMIN_PASSWORD_LENGTH} caracteres.
                </p>
              )}
            </div>

            <div className="pnl-form-field">
              <label htmlFor="pnl-account-role" className="pnl-filter-label">
                Rol
              </label>
              <select
                id="pnl-account-role"
                name="role"
                className="pnl-filter-select"
                value={role}
                disabled={isCreating}
                aria-invalid={Boolean(fieldErrors.role)}
                onChange={(event) => {
                  setRole(event.target.value as AdminRole);
                  clearFieldError("role");
                }}
              >
                {CREATABLE_ROLES.map((roleOption) => (
                  <option key={roleOption} value={roleOption}>
                    {roleOption}
                  </option>
                ))}
              </select>
              {fieldErrors.role && (
                <p className="pnl-field-error">{fieldErrors.role}</p>
              )}
            </div>
          </div>

          <div className="pnl-form-actions">
            <button
              type="submit"
              className="pnl-admin-primary-btn"
              disabled={isCreating}
              aria-busy={isCreating}
            >
              <UserPlus size={16} aria-hidden="true" />
              <span>{isCreating ? "Creando cuenta..." : "Crear cuenta"}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Tabla de cuentas registradas (RF-24, RF-25) */}
      <section
        className="pnl-table-card"
        aria-labelledby="pnl-accounts-table-heading"
      >
        <div className="pnl-table-card-head">
          <div>
            <h2
              id="pnl-accounts-table-heading"
              className="pnl-super-card-title"
            >
              Cuentas registradas
            </h2>
            <p className="pnl-super-card-desc tabular-num">
              Total de cuentas administradoras: {accounts.length}
            </p>
          </div>
        </div>

        {(tableError || tableStatus) && (
          <div className="pnl-table-card-banner">
            {tableError && (
              <div
                className="pnl-admin-feedback is-error"
                role="alert"
                aria-live="assertive"
              >
                <span className="pnl-inline-feedback-text">
                  <AlertCircle size={17} aria-hidden="true" />
                  <span>{tableError}</span>
                </span>
              </div>
            )}
            {tableStatus && (
              <div
                className="pnl-admin-feedback is-info"
                role="status"
                aria-live="polite"
              >
                <span className="pnl-inline-feedback-text">
                  <CheckCircle2 size={17} aria-hidden="true" />
                  <span>{tableStatus}</span>
                </span>
              </div>
            )}
          </div>
        )}

        <div className="pnl-table-scroll">
          <table
            className="pnl-super-table pnl-accounts-table"
            aria-label="Cuentas administradoras"
          >
            <thead>
              <tr>
                <th scope="col">Nombre</th>
                <th scope="col">Correo</th>
                <th scope="col">Rol</th>
                <th scope="col">Permisos</th>
                <th scope="col">Estado</th>
                <th scope="col">Acciones</th>
              </tr>
            </thead>
            <tbody>
              {accounts.map((account) => {
                const isPending = pendingAccountIds?.has(account.id) ?? false;
                const toggleAction =
                  account.status === "Activo" ? "suspend" : "reactivate";
                const toggleCheck = canModifyAccountStatusOrRevoke(
                  account,
                  currentUserId,
                  accounts,
                  toggleAction,
                );
                const revokeCheck = canModifyAccountStatusOrRevoke(
                  account,
                  currentUserId,
                  accounts,
                  "revoke",
                );
                const isProtected =
                  !toggleCheck.allowed && !revokeCheck.allowed;
                const protectionReason =
                  toggleCheck.reason ?? revokeCheck.reason;

                return (
                  <tr key={account.id} data-account-id={account.id}>
                    <td>
                      <div className="pnl-cell-stack">
                        <span className="pnl-cell-primary">{account.name}</span>
                        {(account.isOwner || account.id === currentUserId) && (
                          <span className="pnl-cell-sub">
                            {account.isOwner && account.id === currentUserId
                              ? "Titular · Tu sesión actual"
                              : account.isOwner
                                ? "Cuenta titular"
                                : "Tu sesión actual"}
                          </span>
                        )}
                      </div>
                    </td>

                    <td>
                      <span className="pnl-cell-sub">{account.email}</span>
                    </td>

                    <td>
                      <span
                        className={`pnl-role-badge ${
                          account.role === "Super Admin"
                            ? "is-super"
                            : "is-admin"
                        }`}
                      >
                        {account.role}
                      </span>
                    </td>

                    <td>
                      <span className="pnl-permissions-text">
                        {getRolePermissionsSummary(account.role)}
                      </span>
                    </td>

                    <td>
                      <span
                        className={`pnl-account-status-badge ${
                          account.status === "Activo"
                            ? "is-active"
                            : "is-suspended"
                        }`}
                      >
                        {account.status}
                      </span>
                    </td>

                    <td>
                      {isProtected ? (
                        <span
                          className="pnl-protected-badge"
                          title={protectionReason}
                        >
                          <Shield size={14} aria-hidden="true" />
                          <span>Cuenta protegida</span>
                        </span>
                      ) : (
                        <div className="pnl-row-actions">
                          {toggleCheck.allowed && (
                            <button
                              type="button"
                              className="pnl-admin-secondary-btn pnl-row-action-btn"
                              disabled={isPending}
                              aria-busy={isPending}
                              onClick={() => void handleToggleStatus(account)}
                            >
                              {account.status === "Activo" ? (
                                <>
                                  <UserX size={15} aria-hidden="true" />
                                  <span>Suspender</span>
                                </>
                              ) : (
                                <>
                                  <UserCheck size={15} aria-hidden="true" />
                                  <span>Reactivar</span>
                                </>
                              )}
                            </button>
                          )}

                          {revokeCheck.allowed ? (
                            <button
                              type="button"
                              className="pnl-danger-btn pnl-row-action-btn"
                              disabled={isPending}
                              onClick={() => {
                                setRevokeError(null);
                                setRevokeTarget(account);
                              }}
                            >
                              <Trash2 size={15} aria-hidden="true" />
                              <span>Revocar</span>
                            </button>
                          ) : (
                            <span
                              className="pnl-protected-badge"
                              title={revokeCheck.reason}
                            >
                              <Shield size={14} aria-hidden="true" />
                              <span>Cuenta protegida</span>
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Diálogo accesible de confirmación para Revocar (RF-24, RNF-3) */}
      {revokeTarget && (
        <div className="pnl-confirm-root">
          <div
            className="pnl-confirm-backdrop"
            aria-hidden="true"
            onClick={() => {
              if (!isRevoking) {
                setRevokeTarget(null);
                setRevokeError(null);
              }
            }}
          />
          <div
            className="pnl-confirm-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="pnl-revoke-dialog-title"
            aria-describedby="pnl-revoke-dialog-desc"
          >
            <div className="pnl-confirm-head">
              <h3 id="pnl-revoke-dialog-title" className="pnl-confirm-title">
                Confirmar revocación de cuenta
              </h3>
              <button
                type="button"
                className="pnl-drawer-close-btn"
                aria-label="Cerrar confirmación"
                disabled={isRevoking}
                onClick={() => {
                  setRevokeTarget(null);
                  setRevokeError(null);
                }}
              >
                <X size={18} aria-hidden="true" />
              </button>
            </div>

            <p id="pnl-revoke-dialog-desc" className="pnl-confirm-desc">
              Estás a punto de eliminar definitivamente la cuenta de{" "}
              <strong>{revokeTarget.name}</strong> ({revokeTarget.email}). Sus
              sesiones activas se cerrarán de inmediato y el correo quedará
              disponible para futuras altas.
            </p>

            {revokeError && (
              <div
                className="pnl-admin-feedback is-error"
                role="alert"
                aria-live="assertive"
              >
                <span className="pnl-inline-feedback-text">
                  <AlertCircle size={17} aria-hidden="true" />
                  <span>{revokeError}</span>
                </span>
              </div>
            )}

            <div className="pnl-confirm-actions">
              <button
                ref={cancelRevokeButtonRef}
                type="button"
                className="pnl-admin-secondary-btn"
                disabled={isRevoking}
                onClick={() => {
                  setRevokeTarget(null);
                  setRevokeError(null);
                }}
              >
                Cancelar
              </button>
              <button
                type="button"
                className="pnl-danger-btn"
                disabled={isRevoking}
                aria-busy={isRevoking}
                onClick={() => void handleConfirmRevoke()}
              >
                <Trash2 size={15} aria-hidden="true" />
                <span>
                  {isRevoking ? "Revocando..." : "Confirmar revocación"}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
