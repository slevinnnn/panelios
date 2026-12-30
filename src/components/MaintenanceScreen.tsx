import React from "react";
import Link from "next/link";
import { PaneliosLogo } from "@/components/PaneliosLogo";
import "./maintenance-screen.css";

export type MaintenanceScreenVariant = "maintenance" | "cotizador-paused";

export interface MaintenanceScreenProps {
  variant: MaintenanceScreenVariant;
}

export function MaintenanceScreen({ variant }: MaintenanceScreenProps) {
  const isMaintenance = variant === "maintenance";

  return (
    <main
      className="pnl-maintenance-shell"
      data-maintenance-screen={variant}
    >
      <section
        className="pnl-maintenance-card"
        aria-labelledby="pnl-maintenance-heading"
      >
        <div className="pnl-maintenance-brand">
          <PaneliosLogo
            width={44}
            height={28}
            className="pnl-maintenance-logo"
          />
          <span className="pnl-maintenance-wordmark">PANELIOS</span>
        </div>

        <div className="pnl-maintenance-status-pill">
          <span className="pnl-maintenance-dot" aria-hidden="true" />
          <span>
            {isMaintenance
              ? "Mantención programada"
              : "Servicio temporalmente pausado"}
          </span>
        </div>

        <h1 id="pnl-maintenance-heading" className="pnl-maintenance-title">
          {isMaintenance
            ? "Sitio en mantención programada"
            : "Cotizador temporalmente pausado"}
        </h1>

        <p className="pnl-maintenance-copy">
          {isMaintenance
            ? "Estamos realizando mejoras en la plataforma de Panelios para brindarte una mejor experiencia. Volveremos a estar en línea muy pronto."
            : "Nuestro cotizador solar en línea se encuentra temporalmente pausado mientras actualizamos parámetros técnicos y comerciales. Puedes volver al inicio o escribirnos para recibir asistencia."}
        </p>

        {!isMaintenance && (
          <div className="pnl-maintenance-actions">
            <Link href="/" className="pnl-maintenance-cta">
              Volver al inicio
            </Link>
          </div>
        )}

        <div className="pnl-maintenance-contact">
          <span>Canales directos de atención comercial:</span>
          <div className="pnl-maintenance-contact-links">
            <a
              href="mailto:cotizaciones@panelios.cl"
              className="pnl-maintenance-contact-link"
            >
              cotizaciones@panelios.cl
            </a>
            <a
              href="tel:+56965919089"
              className="pnl-maintenance-contact-link"
            >
              +569 65919089
            </a>
          </div>
        </div>
      </section>
    </main>
  );
}
