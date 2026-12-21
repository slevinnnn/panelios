"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  DatabaseBackup,
  Download,
} from "lucide-react";
import { trimAuditEntries } from "@/lib/admin-auth-logic";
import type {
  AuditEntry,
  PlatformConfig,
  PlatformSwitches,
} from "@/lib/admin-types";

export interface SwitchToggleResult {
  ok: boolean;
  config?: PlatformConfig;
  error?: string;
}

export interface BackupDownloadResult {
  ok: boolean;
  filename?: string;
  error?: string;
}

export interface AdminPlatformViewProps {
  switches: PlatformSwitches;
  audit: readonly AuditEntry[];
  pendingSwitchKeys?: ReadonlySet<keyof PlatformSwitches>;
  isDownloadingBackup?: boolean;
  onToggleSwitch: (
    key: keyof PlatformSwitches,
    nextValue: boolean,
  ) => Promise<SwitchToggleResult>;
  onDownloadBackup: () => Promise<BackupDownloadResult>;
}

interface SwitchDefinition {
  key: keyof PlatformSwitches;
  label: string;
  description: string;
  activeTone?: "electric" | "danger";
}

const PLATFORM_SWITCH_DEFINITIONS: readonly SwitchDefinition[] = [
  {
    key: "cotizadorActive",
    label: "Cotizador público activo",
    description:
      "Permite a los visitantes calcular y enviar nuevas cotizaciones en /cotizador. Al desactivarlo, se muestra un aviso de pausa temporal y el servidor rechaza nuevos envíos.",
    activeTone: "electric",
  },
  {
    key: "showPricesToClient",
    label: "Mostrar precios estimados al cliente",
    description:
      "Muestra la inversión estimada en CLP y la tarjeta Retorno de inversión en /cotizador. Al desactivarlo, se ocultan únicamente esos montos al cliente manteniendo visible el ahorro mensual y el cálculo interno completo.",
    activeTone: "electric",
  },
  {
    key: "maintenanceMode",
    label: "Modo mantención",
    description:
      "Pausa todo el sitio público con la pantalla de mantención programada de Panelios y rechaza nuevas cotizaciones. Solo /ingresar, /administrador y /admin permanecen operativos.",
    activeTone: "danger",
  },
  {
    key: "notifyQuotesByEmail",
    label: "Notificar cotizaciones por correo",
    description:
      "Envía el detalle técnico completo de cada nueva cotización a los correos internos configurados (gmromanivan@gmail.com y danielbm3012@gmail.com). La copia al cliente se envía siempre.",
    activeTone: "electric",
  },
  {
    key: "notifyQuotesByWhatsapp",
    label: "Notificar cotizaciones por WhatsApp",
    description:
      "Envía la notificación completa de cada nueva cotización al WhatsApp de la empresa (+569 65919089). Desactívalo si prefieres recibir alertas únicamente por correo.",
    activeTone: "electric",
  },
] as const;

function formatAuditTimestamp(iso: string): string {
  const parsed = Date.parse(iso);
  if (!Number.isFinite(parsed)) return "—";
  try {
    return new Intl.DateTimeFormat("es-CL", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).format(new Date(parsed));
  } catch {
    return iso;
  }
}

export function AdminPlatformView({
  switches,
  audit,
  pendingSwitchKeys,
  isDownloadingBackup = false,
  onToggleSwitch,
  onDownloadBackup,
}: AdminPlatformViewProps) {
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [switchStatus, setSwitchStatus] = useState<string | null>(null);
  const [backupError, setBackupError] = useState<string | null>(null);
  const [backupStatus, setBackupStatus] = useState<string | null>(null);

  const orderedAudit = useMemo(() => trimAuditEntries(audit), [audit]);

  async function handleSwitchClick(item: SwitchDefinition) {
    const currentValue = Boolean(switches[item.key] ?? true);
    const nextValue = !currentValue;
    setSwitchError(null);
    setSwitchStatus(null);

    const result = await onToggleSwitch(item.key, nextValue);
    if (!result.ok) {
      setSwitchError(
        result.error ??
          `No fue posible actualizar "${item.label}". Se revirtió al último estado confirmado.`,
      );
      return;
    }

    setSwitchStatus(
      `${item.label}: ${nextValue ? "activado" : "desactivado"} en vivo.`,
    );
  }

  async function handleBackupClick() {
    setBackupError(null);
    setBackupStatus(null);

    const result = await onDownloadBackup();
    if (!result.ok) {
      setBackupError(
        result.error ??
          "No fue posible descargar el respaldo JSON. Inténtalo nuevamente.",
      );
      return;
    }

    setBackupStatus(
      result.filename
        ? `Respaldo descargado: ${result.filename}`
        : "Respaldo JSON descargado correctamente.",
    );
  }

  return (
    <div className="pnl-super-stack" data-admin-view="platform">
      {/* Interruptores globales de plataforma (RF-29) */}
      <section
        className="pnl-super-card"
        aria-labelledby="pnl-switches-heading"
      >
        <div className="pnl-super-card-head">
          <h2 id="pnl-switches-heading" className="pnl-super-card-title">
            Interruptores globales en vivo
          </h2>
          <p className="pnl-super-card-desc">
            Cada cambio se guarda inmediatamente en el servidor, se sincroniza
            con el sitio público y queda registrado en la auditoría.
          </p>
        </div>

        {switchError && (
          <div
            className="pnl-admin-feedback is-error"
            role="alert"
            aria-live="assertive"
          >
            <span className="pnl-inline-feedback-text">
              <AlertCircle size={17} aria-hidden="true" />
              <span>{switchError}</span>
            </span>
          </div>
        )}

        {switchStatus && (
          <div
            className="pnl-admin-feedback is-info"
            role="status"
            aria-live="polite"
          >
            <span className="pnl-inline-feedback-text">
              <CheckCircle2 size={17} aria-hidden="true" />
              <span>{switchStatus}</span>
            </span>
          </div>
        )}

        <div className="pnl-switch-list">
          {PLATFORM_SWITCH_DEFINITIONS.map((item) => {
            const isChecked = Boolean(switches[item.key] ?? true);
            const isPending = pendingSwitchKeys?.has(item.key) ?? false;
            const isDangerActive =
              item.activeTone === "danger" && isChecked;

            return (
              <div
                key={item.key}
                className={`pnl-switch-row${
                  isDangerActive ? " is-maintenance-on" : ""
                }`}
              >
                <div className="pnl-switch-info">
                  <div className="pnl-switch-title-row">
                    <span className="pnl-switch-title">{item.label}</span>
                    <span
                      className={`pnl-switch-state-pill ${
                        isDangerActive
                          ? "is-danger"
                          : isChecked
                            ? "is-on"
                            : "is-off"
                      }`}
                    >
                      {isChecked ? "Activo" : "Inactivo"}
                    </span>
                  </div>
                  <p className="pnl-switch-desc">{item.description}</p>
                </div>

                <button
                  type="button"
                  role="switch"
                  aria-checked={isChecked}
                  aria-label={item.label}
                  disabled={isPending}
                  aria-busy={isPending}
                  className={`pnl-switch${isChecked ? " is-checked" : ""}${
                    isDangerActive ? " is-danger" : ""
                  }`}
                  onClick={() => void handleSwitchClick(item)}
                >
                  <span className="pnl-switch-thumb" aria-hidden="true" />
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Respaldo JSON completo (RF-30) */}
      <section
        className="pnl-super-card"
        aria-labelledby="pnl-backup-heading"
      >
        <div className="pnl-backup-row">
          <div className="pnl-super-card-head">
            <h2 id="pnl-backup-heading" className="pnl-super-card-title">
              Respaldo completo de plataforma
            </h2>
            <p className="pnl-super-card-desc">
              Descarga un archivo JSON con marca de tiempo que incluye precios,
              tarifas, interruptores, cotizaciones reales, registro de auditoría
              y cuentas administradoras sin contraseñas ni credenciales
              secretas.
            </p>
          </div>

          <button
            type="button"
            className="pnl-admin-primary-btn pnl-backup-btn"
            disabled={isDownloadingBackup}
            aria-busy={isDownloadingBackup}
            onClick={() => void handleBackupClick()}
          >
            {isDownloadingBackup ? (
              <DatabaseBackup size={16} aria-hidden="true" />
            ) : (
              <Download size={16} aria-hidden="true" />
            )}
            <span>
              {isDownloadingBackup
                ? "Generando respaldo..."
                : "Descargar respaldo JSON"}
            </span>
          </button>
        </div>

        {backupError && (
          <div
            className="pnl-admin-feedback is-error"
            role="alert"
            aria-live="assertive"
          >
            <span className="pnl-inline-feedback-text">
              <AlertCircle size={17} aria-hidden="true" />
              <span>{backupError}</span>
            </span>
          </div>
        )}

        {backupStatus && (
          <div
            className="pnl-admin-feedback is-info"
            role="status"
            aria-live="polite"
          >
            <span className="pnl-inline-feedback-text">
              <CheckCircle2 size={17} aria-hidden="true" />
              <span>{backupStatus}</span>
            </span>
          </div>
        )}
      </section>

      {/* Tabla Registro de auditoría en orden cronológico inverso (RF-31) */}
      <section
        className="pnl-table-card"
        aria-labelledby="pnl-audit-heading"
      >
        <div className="pnl-table-card-head">
          <div>
            <h2 id="pnl-audit-heading" className="pnl-super-card-title">
              Registro de auditoría
            </h2>
            <p className="pnl-super-card-desc tabular-num">
              Mostrando {orderedAudit.length}{" "}
              {orderedAudit.length === 1 ? "evento" : "eventos"} del más
              reciente al más antiguo.
            </p>
          </div>
        </div>

        {orderedAudit.length === 0 ? (
          <div className="pnl-table-empty">
            <h3 className="pnl-table-empty-title">
              Aún no hay eventos registrados en la auditoría
            </h3>
            <p className="pnl-table-empty-text">
              Los inicios de sesión, cambios comerciales, ajustes de precios,
              interruptores y respaldos aparecerán aquí automáticamente.
            </p>
          </div>
        ) : (
          <div className="pnl-table-scroll">
            <table
              className="pnl-super-table pnl-audit-table"
              aria-label="Registro de auditoría"
            >
              <thead>
                <tr>
                  <th scope="col">Fecha y hora</th>
                  <th scope="col">Usuario</th>
                  <th scope="col">Rol</th>
                  <th scope="col">Acción</th>
                </tr>
              </thead>
              <tbody>
                {orderedAudit.map((entry) => (
                  <tr key={entry.id}>
                    <td>
                      <span className="pnl-audit-time tabular-num">
                        {formatAuditTimestamp(entry.timestamp)}
                      </span>
                    </td>
                    <td>
                      <span className="pnl-cell-primary">
                        {entry.actorName || "Sistema"}
                      </span>
                    </td>
                    <td>
                      <span
                        className={`pnl-role-badge ${
                          entry.actorRole === "Super Admin"
                            ? "is-super"
                            : entry.actorRole === "Admin"
                              ? "is-admin"
                              : "is-system"
                        }`}
                      >
                        {entry.actorRole}
                      </span>
                    </td>
                    <td>
                      <span className="pnl-audit-action">{entry.action}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
